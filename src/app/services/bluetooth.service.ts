import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { BleClient, numberToUUID } from '@capacitor-community/bluetooth-le';

export interface ThermometerDevice {
  deviceId: string;
  name: string;
  rssi?: number;
}

export interface TemperatureReading {
  temperature: number;
  timestamp: Date;
  unit: 'celsius' | 'fahrenheit';
}

@Injectable({
  providedIn: 'root'
})
export class BluetoothService {
  // BehaviorSubjects for reactive state management
  private _isConnected = new BehaviorSubject<boolean>(false);
  private _currentDevice = new BehaviorSubject<ThermometerDevice | null>(null);
  private _temperature = new BehaviorSubject<TemperatureReading | null>(null);
  private _isScanning = new BehaviorSubject<boolean>(false);

  // Public observables
  public isConnected$ = this._isConnected.asObservable();
  public currentDevice$ = this._currentDevice.asObservable();
  public temperature$ = this._temperature.asObservable();
  public isScanning$ = this._isScanning.asObservable();

  // Service UUIDs for thermometer (these are example UUIDs - adjust for your device)
  private readonly THERMOMETER_SERVICE_UUID = '1809'; // Health Thermometer Service
  private readonly TEMPERATURE_CHARACTERISTIC_UUID = '2A1C'; // Temperature Measurement

  constructor() {
    this.initializeBluetooth();
  }

  private async initializeBluetooth() {
    try {
      await BleClient.initialize();
      console.log('Bluetooth initialized successfully');
    } catch (error) {
      console.error('Failed to initialize Bluetooth:', error);
    }
  }

  async requestPermissions(): Promise<boolean> {
    try {
      // For permissions, we just need to check if Bluetooth is enabled
      const isEnabled = await BleClient.isEnabled();
      return isEnabled;
    } catch (error) {
      console.error('Permission request failed:', error);
      return false;
    }
  }

  async startScan(): Promise<ThermometerDevice[]> {
    try {
      this._isScanning.next(true);
      
      const devices: ThermometerDevice[] = [];
      
      await BleClient.requestLEScan(
        {
          services: [this.THERMOMETER_SERVICE_UUID],
          allowDuplicates: false
        },
        (result) => {
          if (result.device.name) {
            const device: ThermometerDevice = {
              deviceId: result.device.deviceId,
              name: result.device.name,
              rssi: result.rssi
            };
            
            // Check if device already exists
            if (!devices.find(d => d.deviceId === device.deviceId)) {
              devices.push(device);
            }
          }
        }
      );

      // Stop scanning after 10 seconds
      setTimeout(async () => {
        try {
          await BleClient.stopLEScan();
        } catch (error) {
          console.log('Scan already stopped or failed to stop');
        }
        this._isScanning.next(false);
      }, 10000);

      return devices;
    } catch (error) {
      console.error('Scan failed:', error);
      this._isScanning.next(false);
      throw error;
    }
  }

  async connectToDevice(device: ThermometerDevice): Promise<void> {
    try {
      await BleClient.connect(device.deviceId);
      
      this._currentDevice.next(device);
      this._isConnected.next(true);
      
      // Start monitoring temperature
      this.startTemperatureMonitoring(device.deviceId);
      
      console.log(`Connected to ${device.name}`);
    } catch (error) {
      console.error('Connection failed:', error);
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    try {
      if (this._currentDevice.value) {
        await BleClient.disconnect(this._currentDevice.value.deviceId);
      }
      
      this._isConnected.next(false);
      this._currentDevice.next(null);
      this._temperature.next(null);
      
      console.log('Disconnected from device');
    } catch (error) {
      console.error('Disconnect failed:', error);
      throw error;
    }
  }

  private async startTemperatureMonitoring(deviceId: string) {
    try {
      await BleClient.startNotifications(
        deviceId,
        this.THERMOMETER_SERVICE_UUID,
        this.TEMPERATURE_CHARACTERISTIC_UUID,
        (value) => {
          // Parse temperature data (this depends on your device's data format)
          const temperature = this.parseTemperatureData(value);
          if (temperature) {
            this._temperature.next(temperature);
          }
        }
      );
    } catch (error) {
      console.error('Failed to start temperature monitoring:', error);
    }
  }

  private parseTemperatureData(data: DataView): TemperatureReading | null {
    try {
      // This is a basic example - adjust based on your device's data format
      // Most thermometers send temperature as a 16-bit signed integer in 0.01°C units
      const temperature = data.getInt16(0, true) / 100; // Convert from 0.01°C to °C
      
      return {
        temperature,
        timestamp: new Date(),
        unit: 'celsius'
      };
    } catch (error) {
      console.error('Failed to parse temperature data:', error);
      return null;
    }
  }

  async readTemperature(): Promise<TemperatureReading | null> {
    try {
      if (!this._currentDevice.value) {
        throw new Error('No device connected');
      }

      const data = await BleClient.read(
        this._currentDevice.value.deviceId,
        this.THERMOMETER_SERVICE_UUID,
        this.TEMPERATURE_CHARACTERISTIC_UUID
      );

      return this.parseTemperatureData(data);
    } catch (error) {
      console.error('Failed to read temperature:', error);
      return null;
    }
  }
}
