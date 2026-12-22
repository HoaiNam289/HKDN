import { Award, BookOpen, FileCheck, History, Home, LayoutDashboard, ScrollText, ShieldCheck, User, Users, type LucideIcon } from 'lucide-react';
import type { RoleCode } from './auth/AuthContext';

export interface NavItem {
  name: string;
  href: string;
  icon: LucideIcon;
  exact?: boolean;
  role?: RoleCode;
}

const verify: NavItem = { name: 'Xác thực chứng chỉ', href: '/verify', icon: ShieldCheck };
const studentDashboard: NavItem = {
  name: 'Tổng quan sinh viên', href: '/student/dashboard', icon: LayoutDashboard, role: 'STUDENT', exact: true,
};
const adminDashboard: NavItem = {
  name: 'Quản trị', href: '/dashboard', icon: LayoutDashboard, role: 'ADMIN', exact: true,
};
const issuerDashboard: NavItem = {
  name: 'Không gian Issuer', href: '/issuer/dashboard', icon: FileCheck, role: 'ISSUER', exact: true,
};
const profileItem: NavItem = { name: 'Thông tin cá nhân', href: '/profile', icon: User };

const portalItems: NavItem[] = [
  { name: 'Trang chủ', href: '/home', icon: Home, exact: true },
  studentDashboard,
  issuerDashboard,
  { name: 'Chứng chỉ của tôi', href: '/student/certificates', icon: Award, role: 'STUDENT' },
  { name: 'Thư viện học liệu', href: '/student/materials', icon: BookOpen, role: 'STUDENT' },
  { name: 'Quản lý chứng chỉ', href: '/issuer/certificates', icon: Award, role: 'ISSUER' },
  { name: 'Quản lý học liệu', href: '/issuer/materials', icon: BookOpen, role: 'ISSUER' },
  { name: 'Lịch sử xác thực', href: '/issuer/verifications', icon: History, role: 'ISSUER' },
  verify,
  adminDashboard,
];

const accountItems: NavItem[] = [
  profileItem,
  studentDashboard,
  issuerDashboard,
  adminDashboard,
];

export const adminMenu: NavItem[] = [
  { ...adminDashboard, name: 'Tổng quan' },
  { name: 'Quản lý chứng chỉ', href: '/dashboard/certificates', icon: Award },
  { name: 'Quản lý học liệu', href: '/dashboard/materials', icon: BookOpen },
  { name: 'Quản lý tài khoản', href: '/dashboard/users', icon: Users },
  { name: 'Lịch sử xác thực', href: '/dashboard/verifications', icon: History },
  verify,
  { name: 'Audit log', href: '/dashboard/audit-logs', icon: ScrollText },
];

export function getPortalMenu(hasRole: (role: RoleCode) => boolean) {
  const visible = (item: NavItem) => !item.role || hasRole(item.role);
  return { main: portalItems.filter(visible), account: accountItems.filter(visible) };
}
