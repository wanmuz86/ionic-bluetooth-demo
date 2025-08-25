import { Component, OnInit, OnDestroy } from '@angular/core';
import { BluetoothService, ThermometerDevice, TemperatureReading } from '../services/bluetooth.service';
import { Subscription } from 'rxjs';
import { AlertController, LoadingController, ToastController } from '@ionic/angular';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonicModule
  ]
})
export class HomePage implements OnInit, OnDestroy {
  devices: ThermometerDevice[] = [];
  currentDevice: ThermometerDevice | null = null;
  isConnected = false;
  isScanning = false;
  currentTemperature: TemperatureReading | null = null;
  temperatureHistory: TemperatureReading[] = [];
  
  private subscriptions: Subscription[] = [];

  constructor(
    private bluetoothService: BluetoothService,
    private alertController: AlertController,
    private loadingController: LoadingController,
    private toastController: ToastController
  ) {}

  ngOnInit() {
    this.subscribeToBluetoothEvents();
    this.checkPermissions();
  }

  ngOnDestroy() {
    this.subscriptions.forEach(sub => sub.unsubscribe());
  }

  private subscribeToBluetoothEvents() {
    this.subscriptions.push(
      this.bluetoothService.isConnected$.subscribe(connected => {
        this.isConnected = connected;
      })
    );

    this.subscriptions.push(
      this.bluetoothService.currentDevice$.subscribe(device => {
        this.currentDevice = device;
      })
    );

    this.subscriptions.push(
      this.bluetoothService.temperature$.subscribe(reading => {
        if (reading) {
          this.currentTemperature = reading;
          this.temperatureHistory.unshift(reading);
          
          // Keep only last 10 readings
          if (this.temperatureHistory.length > 10) {
            this.temperatureHistory = this.temperatureHistory.slice(0, 10);
          }
        }
      })
    );

    this.subscriptions.push(
      this.bluetoothService.isScanning$.subscribe(scanning => {
        this.isScanning = scanning;
      })
    );
  }

  async checkPermissions() {
    try {
      const hasPermissions = await this.bluetoothService.requestPermissions();
      if (!hasPermissions) {
        this.showAlert('Permissions Required', 'Bluetooth and location permissions are required to use this app.');
      }
    } catch (error) {
      console.error('Error checking permissions:', error);
    }
  }

  async startScan() {
    try {
      const loading = await this.loadingController.create({
        message: 'Scanning for thermometers...',
        duration: 10000
      });
      await loading.present();

      this.devices = [];
      const foundDevices = await this.bluetoothService.startScan();
      this.devices = foundDevices;

      await loading.dismiss();

      if (foundDevices.length === 0) {
        this.showToast('No thermometers found. Make sure your device is turned on and nearby.');
      } else {
        this.showToast(`Found ${foundDevices.length} device(s)`);
      }
    } catch (error) {
      console.error('Error starting scan:', error);
      this.showAlert('Scan Error', 'Failed to start Bluetooth scan. Please check your Bluetooth settings.');
    }
  }

  async connectToDevice(device: ThermometerDevice) {
    try {
      const loading = await this.loadingController.create({
        message: `Connecting to ${device.name}...`
      });
      await loading.present();

      await this.bluetoothService.connectToDevice(device);
      await loading.dismiss();
      
      this.showToast(`Connected to ${device.name}`);
    } catch (error) {
      console.error('Error connecting to device:', error);
      await this.loadingController.dismiss();
      this.showAlert('Connection Error', 'Failed to connect to the thermometer. Please try again.');
    }
  }

  async disconnect() {
    try {
      const loading = await this.loadingController.create({
        message: 'Disconnecting...'
      });
      await loading.dismiss();

      await this.bluetoothService.disconnect();
      this.showToast('Disconnected from thermometer');
    } catch (error) {
      console.error('Error disconnecting:', error);
      this.showAlert('Disconnect Error', 'Failed to disconnect. Please try again.');
    }
  }

  async refreshTemperature() {
    if (!this.isConnected || !this.currentDevice) {
      this.showToast('Not connected to any device');
      return;
    }

    try {
      const loading = await this.loadingController.create({
        message: 'Refreshing temperature...',
        duration: 3000
      });
      await loading.present();

      // The service will automatically update the temperature
      // This is just a visual feedback for the user
      await loading.dismiss();
    } catch (error) {
      console.error('Error refreshing temperature:', error);
      await this.loadingController.dismiss();
    }
  }

  private async showAlert(header: string, message: string) {
    const alert = await this.alertController.create({
      header,
      message,
      buttons: ['OK']
    });
    await alert.present();
  }

  private async showToast(message: string) {
    const toast = await this.toastController.create({
      message,
      duration: 3000,
      position: 'bottom'
    });
    await toast.present();
  }

  getTemperatureColor(temperature: number): string {
    if (temperature < 0) return 'primary';
    if (temperature < 20) return 'success';
    if (temperature < 30) return 'warning';
    return 'danger';
  }

  formatTimestamp(timestamp: Date): string {
    return timestamp.toLocaleTimeString();
  }
}

