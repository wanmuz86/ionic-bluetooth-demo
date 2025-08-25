import { TestBed } from '@angular/core/testing';
import { BluetoothService } from './bluetooth.service';

describe('BluetoothService', () => {
  let service: BluetoothService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(BluetoothService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should have initial connection status as false', () => {
    expect(service.getConnectionStatus()).toBe(false);
  });

  it('should have no current device initially', () => {
    expect(service.getCurrentDevice()).toBeNull();
  });
});

