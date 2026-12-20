export type Role = 'EMPLOYEE' | 'MANAGER' | 'ADMIN';

export interface User {
  id: number;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  role: Role;
  department: string | null;
  managerId: number | null;
}

export interface LoginResponse {
  accessToken: string;
  tokenType: string;
  user: User;
}

export interface LeaveType {
  id: number;
  name: string;
  paid: boolean;
}

export interface LeaveBalance {
  leaveTypeId: number;
  leaveType: string;
  paid: boolean;
  allocatedDays: number;
  usedDays: number;
  availableDays: number;
}

export interface LeaveRequest {
  id: number;
  employeeId: number;
  employeeName: string;
  employeeEmail: string;
  department: string | null;
  leaveTypeId: number;
  leaveType: string;
  startDate: string;
  endDate: string;
  durationDays: number;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  reviewerName: string | null;
  reviewerComment: string | null;
  submittedAt: string;
  reviewedAt: string | null;
}

export interface Employee {
  id: number;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  role: Role;
  departmentId: number | null;
  department: string | null;
  managerId: number | null;
  managerName: string | null;
}

export interface Department {
  id: number;
  name: string;
}

export interface AdminSummary {
  employees: number;
  managers: number;
  pending: number;
  approved: number;
  rejected: number;
}

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}
