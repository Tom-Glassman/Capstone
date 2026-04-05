/* eslint-disable no-bitwise */

import { createContext, useContext, useMemo, useState, useRef, ReactNode } from 'react';
import { BleManager, Device } from 'react-native-ble-plx';
import { Buffer } from 'buffer';

const SERVICE_UUID        = "8699a061-6d1e-4dc8-aca8-abd550ae0863";
const DATA_UUID           = "4f86a907-7045-49e0-829d-c32a1cd7d3f0"; // notify — data packets
const CHARACTERISTIC_UUID = "0d0d5f0d-33db-44c3-8f69-cd67e62f05ed"; // write  — commands
// BLE Name: Main Unit

// ── Packet type identifiers ───────────────────────────────────────────────────
const MAIN_PACKET_TYPE_DATA     = 0x01;
const MAIN_PACKET_TYPE_METADATA = 0x02;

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

// CapDataPacket — 16 bytes
// [packet_type(1)] [time(4)] [cap_id(1)] [bar_tilt(2)] [vert_accel(2)]
// [horiz_accel(2)] [lateral_accel(2)] [phase(1)] [status(1)]
export type CapData = {
    time:          number; // ms since exercise start
    capId:         number;
    barTilt:       number; // radians (int16 / 1000)
    verticalAcc:   number; // m/s² (int16 / 100)
    horizontalAcc: number; // m/s²
    lateralAcc:    number; // m/s²
    phase:         number; // 0=rest, 1=concentric, 2=eccentric
    status:        number;
};

// BodyDataPacket — 29 bytes
// [time(4)] [emg_data×6(24)] [status(1)]
export type BodyData = {
    time:       number;   // ms since exercise start
    emgSamples: number[]; // 6 × int32 raw ADC readings
    status:     number;
};

// MainUnitPacket — 67 bytes (MainPacketType = 0x01)
// [time(4)] [MainPacketType(1)] [cap1(16)] [cap2(16)] [body(29)] [status(1)]
export type WPUPacket = {
    time:   number;
    cap1:   CapData;
    cap2:   CapData;
    body:   BodyData;
    status: number;
};

// RepMetadata_MainPacket — 26 bytes (MainPacketType = 0x02)
// [time(4)] [MainPacketType(1)] [rep_meta(20)] [status(1)]
export type RepMetaPacket = {
    time:         number;
    capId:        number;
    repCount:     number;
    tickRepStart: number;
    tickPause:    number;
    tickAscent:   number;
    tickRepEnd:   number;
    status:       number;
};

export type RecordedSession = {
    packets:     WPUPacket[];
    repMetadata: RepMetaPacket[];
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
    latestRepMeta: RepMetaPacket | null;
    systemStatus: number;
    isRecording: boolean;
    startRecording(): Promise<void>;
    stopRecording(): RecordedSession;
};

const BLEContext = createContext<BLEContextType | null>(null);

export function BLEProvider({ children }: { children: ReactNode }) {
    const bleManager = useMemo(() => new BleManager(), []);

    const [allDevices, setAllDevices]       = useState<Device[]>([]);
    const [connectedWPU, setConnectedWPU]   = useState<Device | null>(null);
    const [latestPacket, setLatestPacket]   = useState<WPUPacket | null>(null);
    const [latestRepMeta, setLatestRepMeta] = useState<RepMetaPacket | null>(null);
    const [systemStatus, setSystemStatus]   = useState<number>(WPU_STATUS.OK);
    const [isRecording, setIsRecording]     = useState(false);

    const isRecordingRef    = useRef(false);
    const packetBuffer      = useRef<WPUPacket[]>([]);
    const repMetaBuffer     = useRef<RepMetaPacket[]>([]);
    const connectedWPURef   = useRef<Device | null>(null);

    // ── Packet parsers ────────────────────────────────────────────────────────

    // CapDataPacket starts with packet_type byte, then time, cap_id, accel fields, phase, status
    const parseCapData = (raw: Buffer, offset: number): CapData => ({
        // offset+0: packet_type — skip
        time:          raw.readUInt32LE(offset + 1),
        capId:         raw.readUInt8(offset + 5),
        barTilt:       raw.readInt16LE(offset + 6)  / 1000,
        verticalAcc:   raw.readInt16LE(offset + 8)  / 100,
        horizontalAcc: raw.readInt16LE(offset + 10) / 100,
        lateralAcc:    raw.readInt16LE(offset + 12) / 100,
        phase:         raw.readUInt8(offset + 14),
        status:        raw.readUInt8(offset + 15),
    });

    const parseBodyData = (raw: Buffer, offset: number): BodyData => {
        const time = raw.readUInt32LE(offset);
        const emgSamples: number[] = [];
        for (let i = 0; i < 6; i++) {
            emgSamples.push(raw.readInt32LE(offset + 4 + i * 4));
        }
        return { time, emgSamples, status: raw.readUInt8(offset + 28) };
    };

    // MainUnitPacket layout:
    // [0]  time (4)
    // [4]  MainPacketType (1)
    // [5]  cap1_data (16)
    // [21] cap2_data (16)
    // [37] body_data (29)
    // [66] status (1)
    const parseWPUPacket = (raw: Buffer): WPUPacket => ({
        time:   raw.readUInt32LE(0),
        cap1:   parseCapData(raw, 5),
        cap2:   parseCapData(raw, 21),
        body:   parseBodyData(raw, 37),
        status: raw.readUInt8(66),
    });

    // RepMetadata_MainPacket layout:
    // [0]  time (4)
    // [4]  MainPacketType (1)
    // [5]  rep_meta_data (20) — Cap_RepMetadataPacket
    //        [+0] packet_type (1) — skip
    //        [+1] cap_id (1)
    //        [+2] rep_count (2)
    //        [+4] tick_rep_start (4)
    //        [+8] tick_pause (4)
    //        [+12] tick_ascent (4)
    //        [+16] tick_rep_end (4)
    // [25] status (1)
    const parseRepMetaPacket = (raw: Buffer): RepMetaPacket => ({
        time:         raw.readUInt32LE(0),
        // offset 5+0: packet_type — skip
        capId:        raw.readUInt8(5 + 1),
        repCount:     raw.readUInt16LE(5 + 2),
        tickRepStart: raw.readUInt32LE(5 + 4),
        tickPause:    raw.readUInt32LE(5 + 8),
        tickAscent:   raw.readUInt32LE(5 + 12),
        tickRepEnd:   raw.readUInt32LE(5 + 16),
        status:       raw.readUInt8(25),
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
        packetBuffer.current    = [];
        repMetaBuffer.current   = [];
        isRecordingRef.current  = true;
        setIsRecording(true);
        await sendCommand(CMD_RUN);
    };

    const stopRecording = (): RecordedSession => {
        isRecordingRef.current = false;
        setIsRecording(false);
        sendCommand(CMD_STOP);
        return {
            packets:     packetBuffer.current,
            repMetadata: repMetaBuffer.current,
        };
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
                if (!characteristic?.value) return;

                const raw = Buffer.from(characteristic.value, 'base64');
                // console.log(`[BLE] Packet received — ${raw.length} bytes:`, raw.toString('hex'));

                if (raw.length < 5) {
                    console.warn(`[BLE] Packet too short to read type (${raw.length} bytes)`);
                    return;
                }

                const mainPacketType = raw.readUInt8(4);

                if (mainPacketType === MAIN_PACKET_TYPE_DATA) {
                    if (raw.length < 67) {
                        console.warn(`[BLE] Short data packet (${raw.length}/67 bytes)`);
                        return;
                    }
                    const packet = parseWPUPacket(raw);
                    setLatestPacket(packet);
                    setSystemStatus(packet.status);
                    if (isRecordingRef.current) {
                        packetBuffer.current.push(packet);
                    }

                } else if (mainPacketType === MAIN_PACKET_TYPE_METADATA) {
                    if (raw.length < 26) {
                        console.warn(`[BLE] Short metadata packet (${raw.length}/26 bytes)`);
                        return;
                    }
                    const meta = parseRepMetaPacket(raw);
                    setLatestRepMeta(meta);
                    if (isRecordingRef.current) {
                        repMetaBuffer.current.push(meta);
                    }

                } else {
                    console.warn(`[BLE] Unknown MainPacketType: 0x${mainPacketType.toString(16)}`);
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
            setLatestRepMeta(null);
            setSystemStatus(WPU_STATUS.OK);
            setIsRecording(false);
            isRecordingRef.current = false;
            packetBuffer.current   = [];
            repMetaBuffer.current  = [];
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
            latestRepMeta,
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
