/* eslint-disable no-bitwise */

import {useMemo, useState} from "react";
import {BleError, BleManager, Characteristic, Device} from "react-native-ble-plx"

const SERVICEUUID = "cf219075-3e0d-4c65-8ff9-09ffaee37b8d";
const CHARACTERISTICUUID = "3098bc29-907d-4bdd-87f0-f2860b41432c";

interface BluetoothLowEnergyApi {
    requestPermissions(): Promise<boolean>;
    scanForPeripherals(): void;
    allDevices: Device[];
    connectToDevice: (deviceId: Device) => Promise<void>
    connectedDevice: Device | null;
    position: number;
}

function useBLE(): BluetoothLowEnergyApi {
    const bleManager = useMemo(() => new BleManager(), []);

    const [allDevices, setAllDevices] = useState<Device[]>([]);
    const [ connectedDevice, setConnectedDevice] = useState<Device | null>(null);
    const [ position, setPosition ] = useState<number>(-1)

    const requestPermissions = async () => {
        return true;
    }

    const isDuplicateDevice = (devices: Device[], nextDevice: Device) =>
        devices.findIndex((device) => nextDevice.id === device.id) > -1;

    const scanForPeripherals = () => {
        bleManager.startDeviceScan(null, null, (error, device) => {
            if (error) {
                console.log(error)
            }
            if (device
                 && device.name?.includes("Bar")
            ) {
                setAllDevices((prevState) => {
                    if (!isDuplicateDevice(prevState, device)) {
                        return [...prevState, device];
                    }
                    return prevState;
                })
            }
        })
    }
    const connectToDevice = async (device: Device) => {
        try {
            const deviceConnection = await bleManager.connectToDevice(device.id);
            setConnectedDevice(deviceConnection);
            await deviceConnection.discoverAllServicesAndCharacteristics()
            bleManager.stopDeviceScan()
            console.log("Am I getting Here?")
            startStreamingData(deviceConnection)
            console.log("Device Conneced")
        } catch (e) {
            console.log("Failed to Connect", e)
        }
    }

    const parseIMUData = (raw: Buffer) => {
        console.log("Im in parseImUData")
        const accX = raw.readInt16LE(0) / 1000;
        const accY = raw.readInt16LE(2) / 1000;
        const accZ = raw.readInt16LE(4) / 1000;
        const gyrX = raw.readInt16LE(6) / 10;
        const gyrY = raw.readInt16LE(8) / 10;
        const gyrZ = raw.readInt16LE(10) / 10;

        console.log(`Acc: ${accX}, ${accY}, ${accZ}`);
        console.log(`Gyr: ${gyrX}, ${gyrY}, ${gyrZ}`);
        setPosition(accX)
    };

    const onPosUpdate = (

        error: BleError | null,
        characteristic: Characteristic | null
    )=> {
        if (error) {
            console.log(error);
            return -1;
        }
        else if (!characteristic?.value) {
            console.log("No data was received")
            return
        }
        if (characteristic.value) {
            console.log("I am reading something")
            const raw = Buffer.from(characteristic.value, "base64");
            //setPosition(raw)
        }
        console.log("somethings wrong");

    }

    const startStreamingData = async (device: Device) => {
        if (device) {
            console.log("Starting streaming")
            device.monitorCharacteristicForService(
                SERVICEUUID,
                CHARACTERISTICUUID,
                (error, characteristic) => {
                    if (error) {
                        console.log(error)
                        return;
                    }
                    if (characteristic?.value) {
                        const raw = Buffer.from(characteristic.value, "base64");
                        console.log("Should Be Parsing")
                        parseIMUData(raw)
                    }
                    console.log("If without else")
                },
            )
        } else {
            console.log("No Device Connected")
        }
    }

    return {
        scanForPeripherals,
        requestPermissions,
        allDevices,
        connectToDevice,
        connectedDevice,
        position,
    }
}

export default useBLE;