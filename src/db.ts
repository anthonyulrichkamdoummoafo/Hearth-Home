import Dexie, { type Table } from 'dexie';

export interface Property {
  id?: number;
  name: string;
  address: string;
  description?: string;
  type: 'Residential' | 'Commercial' | 'Industrial';
  rentAmount: number;
  status: 'Available' | 'Occupied' | 'Maintenance';
  createdAt: number;
}

export interface Tenant {
  id?: number;
  propertyId: number;
  name: string;
  email: string;
  phone: string;
  leaseStart: string;
  leaseEnd: string;
}

export interface Payment {
  id?: number;
  tenantId: number;
  propertyId: number;
  amount: number;
  balance: number;
  date: string;
  month: string;
  status: 'Fully Paid' | 'Partially Paid' | 'Unpaid' | 'Overpaid';
}

export class RentDatabase extends Dexie {
  properties!: Table<Property>;
  tenants!: Table<Tenant>;
  payments!: Table<Payment>;

  constructor() {
    super('RentFlowDB');
    this.version(2).stores({
      properties: '++id, name, type, status',
      tenants: '++id, propertyId, name',
      payments: '++id, tenantId, propertyId, month, status'
    });
  }
}

export const db = new RentDatabase();
