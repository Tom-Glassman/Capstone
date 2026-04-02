/* eslint-disable no-bitwise */

import { createContext, useContext, useMemo, useState, useRef, ReactNode } from 'react';
import { BleManager, Device } from 'react-native-ble-plx';
import { Buffer } from 'buffer';

const SERVICE_UUID        = "8699a061-6d1e-4dc8-aca8-abd550ae0863";
const DATA_UUID           = "4f86a907-7045-49e0-829d-c32a1cd7d3f0"; // notify — 62-byte packets
const CHARACTERISTIC_UUID = "0d0d5f0d-33db-44c3-8f69-cd67e62f05ed"; // write  — commands
// BLE Name: Main Unit

// ── Command byte builder ──────────────────────────────────────────────────────
// Format: [unused(7)] [device(4:6)] [command(0:3)]
const buildCmd = (device: number, command: number): string =>
    Buffer.from([(device << 4) | command]).toString('base64');

const DEVICE = {
    BOTH_CAPS:    0b001,
    CAP1:         0b010,
    CAP2:         0b011,
    BODY:         0b100,
    MAIN_UNIT:    0b101,
    WHOLE_SYSTEM: 0b111,
} as const;

const CMD = {
    PING: 0b0000,
    RUN:  0b1010,
    STOP: 0b1011,
} as const;

// Pre-built command bytes (base64 encoded for react-native-ble-plx)
const CMD_RUN  = buildCmd(DEVICE.WHOLE_SYSTEM, CMD.RUN);  // 0x7A — start exercise tracking
const CMD_STOP = buildCmd(DEVICE.WHOLE_SYSTEM, CMD.STOP); // 0x7B — stop exercise tracking
const CMD_PING = buildCmd(DEVICE.MAIN_UNIT,    CMD.PING); // 0x50 — connection test

// ── Status codes ──────────────────────────────────────────────────────────────
export const WPU_STATUS = {
    OK:      0,
    DC_CAP1: 1, // Cap 1 disconnected
    DC_CAP2: 2, // Cap 2 disconnected
    DC_BODY: 3, // Body system disconnected
    NR_CAP1: 4, // No response from Cap 1
    NR_CAP2: 5, // No response from Cap 2
    NR_BODY: 6, // No response from Body System
} as const;

export function statusLabel(code: number): string {
    switch (code) {
        case WPU_STATUS.DC_CAP1: return 'BSU 1 disconnected';
        case WPU_STATUS.DC_CAP2: return 'BSU 2 disconnected';
        case WPU_STATUS.DC_BODY: return 'Body system disconnected';
        case WPU_STATUS.NR_CAP1: return 'BSU 1 not responding';
        case WPU_STATUS.NR_CAP2: return 'BSU 2 not responding';
        case WPU_STATUS.NR_BODY: return 'Body system not responding';
        default:                 return 'All systems connected';
    }
}

// ── Data types ────────────────────────────────────────────────────────────────

// Cap data — 14 bytes per cap
// [time(4)] [capId(1)] [barTilt(2)] [vertAcc(2)] [horizAcc(2)] [latAcc(2)] [status(1)]
export type CapData = {
    time:          number; // ms since exercise start
    capId:         number; // cap identifier (0 or 1)
    barTilt:       number; // radians (int16 / 1000)
    verticalAcc:   number; // m/s² (int16 / 100)
    horizontalAcc: number; // m/s²
    lateralAcc:    number; // m/s²
    status:        number;
};

// Body data — 29 bytes
// [time(4)] [emg×6(24)] [status(1)]
export type BodyData = {
    time:       number;   // ms since exercise start
    emgSamples: number[]; // 6 × uint32 raw ADC readings
    status:     number;
};

// Full WPU packet — 62 bytes
// [time(4)] [cap1(14)] [cap2(14)] [body(29)] [status(1)]
export type WPUPacket = {
    time:   number;
    cap1:   CapData;
    cap2:   CapData;
    body:   BodyData;
    status: number;
};

export type RecordedSession = {
    packets: WPUPacket[];
};

// ── Context type ──────────────────────────────────────────────────────────────

type BLEContextType = {
    requestPermissions(): Promise<boolean>;
    scanForPeripherals(): void;
    allDevices: Device[];
    connectedWPU: Device | null;
    connectWPU(device: Device): Promise<void>;
    disconnectWPU(): Promise<void>;
    latestPacket: WPUPacket | null;
    systemStatus: number;
    isRecording: boolean;
    startRecording(): Promise<void>;
    stopRecording(): RecordedSession;
};

const BLEContext = createContext<BLEContextType | null>(null);

export function BLEProvider({ children }: { children: ReactNode }) {
    const bleManager = useMemo(() => new BleManager(), []);

    const [allDevices, setAllDevices]     = useState<Device[]>([]);
    const [connectedWPU, setConnectedWPU] = useState<Device | null>(null);
    const [latestPacket, setLatestPacket] = useState<WPUPacket | null>(null);
    const [systemStatus, setSystemStatus] = useState<number>(WPU_STATUS.OK);
    const [isRecording, setIsRecording]   = useState(false);

    const isRecordingRef  = useRef(false);
    const packetBuffer    = useRef<WPUPacket[]>([]);
    const connectedWPURef = useRef<Device | null>(null);

    // ── Packet parsers ────────────────────────────────────────────────────────

    const parseCapData = (raw: Buffer, offset: number): CapData => ({
        time:          raw.readUInt32LE(offset),
        capId:         raw.readUInt8(offset + 4),
        barTilt:       raw.readInt16LE(offset + 5)  / 1000,
        verticalAcc:   raw.readInt16LE(offset + 7)  / 100,
        horizontalAcc: raw.readInt16LE(offset + 9)  / 100,
        lateralAcc:    raw.readInt16LE(offset + 11) / 100,
        status:        raw.readUInt8(offset + 13),
    });

    const parseBodyData = (raw: Buffer, offset: number): BodyData => {
        const time = raw.readUInt32LE(offset);
        const emgSamples: number[] = [];
        for (let i = offset + 4; i < offset + 28; i += 4) {
            emgSamples.push(raw.readUInt32LE(i));
        }
        return { time, emgSamples, status: raw.readUInt8(offset + 28) };
    };

    const parseWPUPacket = (raw: Buffer): WPUPacket => ({
        time:   raw.readUInt32LE(0),
        cap1:   parseCapData(raw, 4),
        cap2:   parseCapData(raw, 18),
        body:   parseBodyData(raw, 32),
        status: raw.readUInt8(61),
    });

    // ── Scanning ──────────────────────────────────────────────────────────────

    const requestPermissions = async () => true;

    const isDuplicateDevice = (devices: Device[], next: Device) =>
        devices.findIndex(d => d.id === next.id) > -1;

    const scanForPeripherals = () => {
        bleManager.startDeviceScan(null, null, (error, device) => {
            if (error) { console.log(error); return; }
            if (device?.name?.includes('MainUnit')) {
                setAllDevices(prev => isDuplicateDevice(prev, device) ? prev : [...prev, device]);
            }
        });
    };

    // ── Commands ──────────────────────────────────────────────────────────────

    const sendCommand = async (commandBase64: string) => {
        const device = connectedWPURef.current;
        if (!device) {
            console.log('[BLE] sendCommand — no device connected, skipping');
            return;
        }
        const hex = Buffer.from(commandBase64, 'base64').toString('hex');
        console.log(`[BLE] Sending command 0x${hex} to ${CHARACTERISTIC_UUID}`);
        try {
            await device.writeCharacteristicWithoutResponseForService(
                SERVICE_UUID,
                CHARACTERISTIC_UUID,
                commandBase64,
            );
            console.log(`[BLE] Command 0x${hex} sent successfully`);
        } catch (e: any) {
            console.log(`[BLE] Command write error (0x${hex}):`, e?.message ?? e);
            console.log('[BLE] Retrying with write-with-response...');
            try {
                await device.writeCharacteristicWithResponseForService(
                    SERVICE_UUID,
                    CHARACTERISTIC_UUID,
                    commandBase64,
                );
                console.log(`[BLE] Command 0x${hex} sent successfully (with response)`);
            } catch (e2: any) {
                console.log(`[BLE] Write-with-response also failed:`, e2?.message ?? e2);
            }
        }
    };

    // ── Recording ─────────────────────────────────────────────────────────────

    const startRecording = async () => {
        packetBuffer.current   = [];
        isRecordingRef.current = true;
        setIsRecording(true);
        await sendCommand(CMD_RUN);
    };

    const stopRecording = (): RecordedSession => {
        isRecordingRef.current = false;
        setIsRecording(false);
        sendCommand(CMD_STOP);
        return { packets: packetBuffer.current };
    };

    // ── Streaming ─────────────────────────────────────────────────────────────

    const streamWPU = (device: Device) => {
        device.monitorCharacteristicForService(
            SERVICE_UUID,
            DATA_UUID,
            (error, characteristic) => {
                if (error) {
                    console.log(`Stream error [${device.name}]:`, error.message);
                    return;
                }
                if (characteristic?.value) {
                    const raw = Buffer.from(characteristic.value, 'base64');
                    console.log(`[BLE] Packet received — ${raw.length} bytes:`, raw.toString('hex'));
                    if (raw.length < 62) {
                        console.warn(`[BLE] Short packet (${raw.length}/62 bytes) — firmware may have devices commented out`);
                        return;
                    }
                    const packet = parseWPUPacket(raw);
                    setLatestPacket(packet);
                    setSystemStatus(packet.status);
                    if (isRecordingRef.current) {
                        packetBuffer.current.push(packet);
                    }
                }
            }
        );
    };

    // ── Disconnect ────────────────────────────────────────────────────────────

    const disconnectWPU = async () => {
        const device = connectedWPURef.current;
        if (!device) return;
        try {
            await bleManager.cancelDeviceConnection(device.id);
        } catch (e) {
            console.log('Disconnect error:', e);
        } finally {
            connectedWPURef.current = null;
            setConnectedWPU(null);
            setLatestPacket(null);
            setSystemStatus(WPU_STATUS.OK);
            setIsRecording(false);
            isRecordingRef.current = false;
            packetBuffer.current = [];
        }
    };

    // ── Connect ───────────────────────────────────────────────────────────────

    const connectWPU = async (device: Device) => {
        try {
            const conn = await bleManager.connectToDevice(device.id);
            await conn.discoverAllServicesAndCharacteristics();
            connectedWPURef.current = conn;
            setConnectedWPU(conn);
            streamWPU(conn);
            await sendCommand(CMD_PING);
        } catch (e) {
            console.log(`Failed to connect WPU [${device.name}]:`, e);
        }
    };

    return (
        <BLEContext.Provider value={{
            requestPermissions,
            scanForPeripherals,
            allDevices,
            connectedWPU,
            connectWPU,
            disconnectWPU,
            latestPacket,
            systemStatus,
            isRecording,
            startRecording,
            stopRecording,
        }}>
            {children}
        </BLEContext.Provider>
    );
}

export function useBLEContext() {
    const context = useContext(BLEContext);
    if (!context) throw new Error('useBLEContext must be used within a BLEProvider');
    return context;
}
