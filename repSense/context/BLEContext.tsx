/* eslint-disable no-bitwise */

import { createContext, useContext, useMemo, useState, useRef, ReactNode } from 'react';
import { BleManager, Device } from 'react-native-ble-plx';

const SERVICE_UUID = "cf219075-3e0d-4c65-8ff9-09ffaee37b8d";
const CHARACTERISTIC_UUID = "3098bc29-907d-4bdd-87f0-f2860b41432c";

export type EMGData = {
    samples: number[]; // raw int16 samples per BLE packet
};

export type IMUData = {
    accX: number;
    accY: number;
    accZ: number;
    gyrX: number;
    gyrY: number;
    gyrZ: number;
};

export type EMGPacket = EMGData & { timestamp: number };
export type IMUPacket = IMUData & { timestamp: number };

export type RecordedSession = {
    emg: EMGPacket[];
    leftIMU: IMUPacket[];
    rightIMU: IMUPacket[];
};

type BLEContextType = {
    requestPermissions(): Promise<boolean>;
    scanForPeripherals(): void;
    allDevices: Device[];
    connectedVest: Device | null;
    connectedLeftCap: Device | null;
    connectedRightCap: Device | null;
    connectVest: (device: Device) => Promise<void>;
    connectLeftCap: (device: Device) => Promise<void>;
    connectRightCap: (device: Device) => Promise<void>;
    vestEMG: EMGData | null;
    leftCapIMU: IMUData | null;
    rightCapIMU: IMUData | null;
    isRecording: boolean;
    startRecording(): void;
    stopRecording(): RecordedSession;
};

const BLEContext = createContext<BLEContextType | null>(null);

export function BLEProvider({ children }: { children: ReactNode }) {
    const bleManager = useMemo(() => new BleManager(), []);

    const [allDevices, setAllDevices] = useState<Device[]>([]);
    const [connectedVest, setConnectedVest] = useState<Device | null>(null);
    const [connectedLeftCap, setConnectedLeftCap] = useState<Device | null>(null);
    const [connectedRightCap, setConnectedRightCap] = useState<Device | null>(null);
    const [vestEMG, setVestEMG] = useState<EMGData | null>(null);
    const [leftCapIMU, setLeftCapIMU] = useState<IMUData | null>(null);
    const [rightCapIMU, setRightCapIMU] = useState<IMUData | null>(null);

    const [isRecording, setIsRecording] = useState(false);
    const isRecordingRef = useRef(false);
    const emgBuffer   = useRef<EMGPacket[]>([]);
    const leftBuffer  = useRef<IMUPacket[]>([]);
    const rightBuffer = useRef<IMUPacket[]>([]);

    const startRecording = () => {
        emgBuffer.current   = [];
        leftBuffer.current  = [];
        rightBuffer.current = [];
        isRecordingRef.current = true;
        setIsRecording(true);
    };

    const stopRecording = (): RecordedSession => {
        isRecordingRef.current = false;
        setIsRecording(false);
        return {
            emg:      emgBuffer.current,
            leftIMU:  leftBuffer.current,
            rightIMU: rightBuffer.current,
        };
    };

    const requestPermissions = async () => true;

    const isDuplicateDevice = (devices: Device[], nextDevice: Device) =>
        devices.findIndex((d) => d.id === nextDevice.id) > -1;

    const scanForPeripherals = () => {
        bleManager.startDeviceScan(null, null, (error, device) => {
            if (error) {
                console.log(error);
                return;
            }
            if (device && device.name?.includes("RepSense")) {
                setAllDevices((prev) => isDuplicateDevice(prev, device) ? prev : [...prev, device]);
            }
        });
    };

    const parseEMGData = (raw: Buffer): EMGData => {
        const samples: number[] = [];
        for (let i = 0; i + 1 < raw.length; i += 2) {
            samples.push(raw.readInt16LE(i));
        }
        return { samples };
    };

    const parseIMUData = (raw: Buffer): IMUData => ({
        accX: raw.readInt16LE(0) / 1000,
        accY: raw.readInt16LE(2) / 1000,
        accZ: raw.readInt16LE(4) / 1000,
        gyrX: raw.readInt16LE(6) / 10,
        gyrY: raw.readInt16LE(8) / 10,
        gyrZ: raw.readInt16LE(10) / 10,
    });

    const streamVest = (device: Device) => {
        device.monitorCharacteristicForService(
            SERVICE_UUID,
            CHARACTERISTIC_UUID,
            (error, characteristic) => {
                if (error) {
                    console.log(`Stream error [${device.name}]:`, error.message);
                    return;
                }
                if (characteristic?.value) {
                    const raw = Buffer.from(characteristic.value, "base64");
                    const data = parseEMGData(raw);
                    setVestEMG(data);
                    if (isRecordingRef.current) {
                        emgBuffer.current.push({ ...data, timestamp: Date.now() });
                    }
                }
            }
        );
    };

    const streamCap = (
        device: Device,
        setIMU: (data: IMUData) => void,
        buffer: React.MutableRefObject<IMUPacket[]>,
    ) => {
        device.monitorCharacteristicForService(
            SERVICE_UUID,
            CHARACTERISTIC_UUID,
            (error, characteristic) => {
                if (error) {
                    console.log(`Stream error [${device.name}]:`, error.message);
                    return;
                }
                if (characteristic?.value) {
                    const raw = Buffer.from(characteristic.value, "base64");
                    const data = parseIMUData(raw);
                    setIMU(data);
                    if (isRecordingRef.current) {
                        buffer.current.push({ ...data, timestamp: Date.now() });
                    }
                }
            }
        );
    };

    const connectVest = async (device: Device) => {
        try {
            const conn = await bleManager.connectToDevice(device.id);
            await conn.discoverAllServicesAndCharacteristics();
            setConnectedVest(conn);
            streamVest(conn);
        } catch (e) {
            console.log(`Failed to connect vest [${device.name}]:`, e);
        }
    };

    const connectLeftCap = async (device: Device) => {
        try {
            const conn = await bleManager.connectToDevice(device.id);
            await conn.discoverAllServicesAndCharacteristics();
            setConnectedLeftCap(conn);
            streamCap(conn, setLeftCapIMU, leftBuffer);
        } catch (e) {
            console.log(`Failed to connect left cap [${device.name}]:`, e);
        }
    };

    const connectRightCap = async (device: Device) => {
        try {
            const conn = await bleManager.connectToDevice(device.id);
            await conn.discoverAllServicesAndCharacteristics();
            setConnectedRightCap(conn);
            streamCap(conn, setRightCapIMU, rightBuffer);
        } catch (e) {
            console.log(`Failed to connect right cap [${device.name}]:`, e);
        }
    };

    return (
        <BLEContext.Provider value={{
            requestPermissions,
            scanForPeripherals,
            allDevices,
            connectedVest,
            connectedLeftCap,
            connectedRightCap,
            connectVest,
            connectLeftCap,
            connectRightCap,
            vestEMG,
            leftCapIMU,
            rightCapIMU,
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
