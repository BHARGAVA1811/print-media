import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import MainLayout from '../layouts/MainLayout';
import { useAuth } from '../hooks/useAuth';
import { useCompany } from '../hooks/useCompany';
import PageLoader from '../components/PageLoader';
import { Login } from '../pages/auth/Login';
import { ForgotPassword } from '../pages/auth/ForgotPassword';
import { ResetPassword } from '../pages/auth/ResetPassword';
import { AccessDenied } from '../pages/auth/AccessDenied';
import { CompanySelection } from '../pages/auth/CompanySelection';

const lazyPage = (importer, exportName) =>
  lazy(() =>
    importer().then((mod) => ({
      default: exportName ? mod[exportName] || mod.default : mod.default,
    }))
  );

const AddCompany = lazyPage(() => import('../pages/auth/AddCompany'), 'AddCompany');
const CompanyDetails = lazyPage(() => import('../pages/auth/CompanyDetails'), 'CompanyDetails');
const CompanyBranchesShell = lazyPage(() => import('../pages/auth/CompanyBranchesShell'), 'CompanyBranchesShell');

const Dashboard = lazyPage(() => import('../pages/dashboard/Dashboard'), 'Dashboard');
const Favorites = lazyPage(() => import('../pages/favorites/Favorites'), 'Favorites');
const PrintOrdersList = lazyPage(() => import('../pages/billing/order-forms/print-media/PrintOrdersList'), 'PrintOrdersList');
const PrintOrderForm = lazyPage(() => import('../pages/billing/order-forms/print-media/PrintOrderForm'), 'PrintOrderForm');
const PrintOrderDetails = lazyPage(() => import('../pages/billing/order-forms/print-media/PrintOrderDetails'), 'PrintOrderDetails');
const ElectronicOrdersList = lazyPage(() => import('../pages/billing/order-forms/electronic-media/ElectronicOrdersList'), 'ElectronicOrdersList');
const ElectronicOrderForm = lazyPage(() => import('../pages/billing/order-forms/electronic-media/ElectronicOrderForm'), 'ElectronicOrderForm');
const ElectronicOrderDetails = lazyPage(() => import('../pages/billing/order-forms/electronic-media/ElectronicOrderDetails'), 'ElectronicOrderDetails');
const PrintROList = lazyPage(() => import('../pages/billing/release-orders/print-media/PrintROList'), 'PrintROList');
const PrintROForm = lazyPage(() => import('../pages/billing/release-orders/print-media/PrintROForm'), 'PrintROForm');
const PrintRODetails = lazyPage(() => import('../pages/billing/release-orders/print-media/PrintRODetails'), 'PrintRODetails');
const ElectronicROList = lazyPage(() => import('../pages/billing/release-orders/electronic-media/ElectronicROList'), 'ElectronicROList');
const ElectronicROForm = lazyPage(() => import('../pages/billing/release-orders/electronic-media/ElectronicROForm'), 'ElectronicROForm');
const ElectronicRODetails = lazyPage(() => import('../pages/billing/release-orders/electronic-media/ElectronicRODetails'), 'ElectronicRODetails');
const PrintMediaDiary = lazyPage(() => import('../pages/billing/release-orders/diary/PrintMediaDiary'), 'PrintMediaDiary');
const ElectronicMediaDiary = lazyPage(() => import('../pages/billing/release-orders/diary/ElectronicMediaDiary'), 'ElectronicMediaDiary');
const PrintRODiaryReport = lazyPage(() => import('../pages/billing/release-orders/reports/PrintRODiaryReport'), 'PrintRODiaryReport');
const ElectronicRODiaryReport = lazyPage(() => import('../pages/billing/release-orders/reports/ElectronicRODiaryReport'), 'ElectronicRODiaryReport');
const ElectronicRORegister = lazyPage(() => import('../pages/billing/release-orders/reports/ElectronicRORegister'), 'ElectronicRORegister');
const PrintClientBillsList = lazyPage(() => import('../pages/billing/client-bills/print-media/PrintClientBillsList'), 'PrintClientBillsList');
const PrintClientBillForm = lazyPage(() => import('../pages/billing/client-bills/print-media/PrintClientBillForm'), 'PrintClientBillForm');
const PrintClientBillDetails = lazyPage(() => import('../pages/billing/client-bills/print-media/PrintClientBillDetails'), 'PrintClientBillDetails');
const ElectronicClientBillsList = lazyPage(() => import('../pages/billing/client-bills/electronic-media/ElectronicClientBillsList'), 'ElectronicClientBillsList');
const ElectronicClientBillForm = lazyPage(() => import('../pages/billing/client-bills/electronic-media/ElectronicClientBillForm'), 'ElectronicClientBillForm');
const ElectronicClientBillDetails = lazyPage(() => import('../pages/billing/client-bills/electronic-media/ElectronicClientBillDetails'), 'ElectronicClientBillDetails');
const PrintBillsForClient = lazyPage(() => import('../pages/billing/client-bills/reports/PrintBillsForClient'), 'PrintBillsForClient');
const PrintClientBillsPending = lazyPage(() => import('../pages/billing/client-bills/reports/PrintClientBillsPending'), 'PrintClientBillsPending');
const ElectronicClientBillsPending = lazyPage(() => import('../pages/billing/client-bills/reports/ElectronicClientBillsPending'), 'ElectronicClientBillsPending');
const PublisherBillsList = lazyPage(() => import('../pages/billing/publisher-bills/print-media/PublisherBillsList'), 'PublisherBillsList');
const PublisherBillForm = lazyPage(() => import('../pages/billing/publisher-bills/print-media/PublisherBillForm'), 'PublisherBillForm');
const PublisherBillDetails = lazyPage(() => import('../pages/billing/publisher-bills/print-media/PublisherBillDetails'), 'PublisherBillDetails');
const ChannelBillsList = lazyPage(() => import('../pages/billing/publisher-bills/electronic-media/ChannelBillsList'), 'ChannelBillsList');
const ChannelBillForm = lazyPage(() => import('../pages/billing/publisher-bills/electronic-media/ChannelBillForm'), 'ChannelBillForm');
const ChannelBillDetails = lazyPage(() => import('../pages/billing/publisher-bills/electronic-media/ChannelBillDetails'), 'ChannelBillDetails');
const PublisherBillsPending = lazyPage(() => import('../pages/billing/publisher-bills/reports/PublisherBillsPending'), 'PublisherBillsPending');
const PublisherBillsRegister = lazyPage(() => import('../pages/billing/publisher-bills/reports/PublisherBillsRegister'), 'PublisherBillsRegister');
const ChannelBillsPending = lazyPage(() => import('../pages/billing/publisher-bills/reports/ChannelBillsPending'), 'ChannelBillsPending');
const ChannelBillsRegister = lazyPage(() => import('../pages/billing/publisher-bills/reports/ChannelBillsRegister'), 'ChannelBillsRegister');
const RecoveryDashboard = lazyPage(() => import('../pages/billing/recovery/RecoveryDashboard'), 'RecoveryDashboard');
const OutstandingStatement = lazyPage(() => import('../pages/billing/recovery/OutstandingStatement'), 'OutstandingStatement');
const ClientOutstandingList = lazyPage(() => import('../pages/billing/recovery/ClientOutstandingList'), 'ClientOutstandingList');
const ClientOutstandingDetails = lazyPage(() => import('../pages/billing/recovery/ClientOutstandingDetails'), 'ClientOutstandingDetails');
const InvoiceAgeingReport = lazyPage(() => import('../pages/billing/recovery/InvoiceAgeingReport'), 'InvoiceAgeingReport');
const CollectionFollowUps = lazyPage(() => import('../pages/billing/recovery/CollectionFollowUps'), 'CollectionFollowUps');
const CollectionFollowUpDetails = lazyPage(() => import('../pages/billing/recovery/CollectionFollowUpDetails'), 'CollectionFollowUpDetails');
const CollectionHistory = lazyPage(() => import('../pages/billing/recovery/CollectionHistory'), 'CollectionHistory');
const PublicationChannelList = lazyPage(() => import('../pages/billing/masters/publications/PublicationChannelList'), 'PublicationChannelList');
const PublicationChannelForm = lazyPage(() => import('../pages/billing/masters/publications/PublicationChannelForm'), 'PublicationChannelForm');
const PositionsList = lazyPage(() => import('../pages/billing/masters/positions/PositionsList'), 'PositionsList');
const PositionForm = lazyPage(() => import('../pages/billing/masters/positions/PositionForm'), 'PositionForm');
const EditionsList = lazyPage(() => import('../pages/billing/masters/editions/EditionsList'), 'EditionsList');
const EditionForm = lazyPage(() => import('../pages/billing/masters/editions/EditionForm'), 'EditionForm');
const LanguagesList = lazyPage(() => import('../pages/billing/masters/languages/LanguagesList'), 'LanguagesList');
const LanguageForm = lazyPage(() => import('../pages/billing/masters/languages/LanguageForm'), 'LanguageForm');
const PayrollDashboard = lazyPage(() => import('../pages/payroll/dashboard/PayrollDashboard'), 'PayrollDashboard');
const EmployeeList = lazyPage(() => import('../pages/payroll/employees/EmployeeList'), 'EmployeeList');
const EmployeeForm = lazyPage(() => import('../pages/payroll/employees/EmployeeForm'), 'EmployeeForm');
const EmployeeDetails = lazyPage(() => import('../pages/payroll/employees/EmployeeDetails'), 'EmployeeDetails');
const DailyAttendance = lazyPage(() => import('../pages/payroll/attendance/DailyAttendance'), 'DailyAttendance');
const MonthlyAttendance = lazyPage(() => import('../pages/payroll/attendance/MonthlyAttendance'), 'MonthlyAttendance');
const AttendanceReport = lazyPage(() => import('../pages/payroll/attendance/AttendanceReport'), 'AttendanceReport');
const LeaveManagementDashboard = lazyPage(() => import('../pages/payroll/leave/LeaveManagementDashboard'), 'LeaveManagementDashboard');
const LeaveApplicationList = lazyPage(() => import('../pages/payroll/leave/LeaveApplicationList'), 'LeaveApplicationList');
const LeaveApplicationForm = lazyPage(() => import('../pages/payroll/leave/LeaveApplicationForm'), 'LeaveApplicationForm');
const LeaveApproval = lazyPage(() => import('../pages/payroll/leave/LeaveApproval'), 'LeaveApproval');
const LeaveBalanceReport = lazyPage(() => import('../pages/payroll/leave/LeaveBalanceReport'), 'LeaveBalanceReport');
const LeavePolicyList = lazyPage(() => import('../pages/payroll/leave/LeavePolicyList'), 'LeavePolicyList');
const LeavePolicyForm = lazyPage(() => import('../pages/payroll/leave/LeavePolicyForm'), 'LeavePolicyForm');
const OptionalHolidayApplicationList = lazyPage(() => import('../pages/payroll/optional-holidays/OptionalHolidayApplicationList'), 'OptionalHolidayApplicationList');
const OptionalHolidayApplicationForm = lazyPage(() => import('../pages/payroll/optional-holidays/OptionalHolidayApplicationForm'), 'OptionalHolidayApplicationForm');
const OptionalHolidayApproval = lazyPage(() => import('../pages/payroll/optional-holidays/OptionalHolidayApproval'), 'OptionalHolidayApproval');
const HolidayCalendar = lazyPage(() => import('../pages/payroll/holidays/HolidayCalendar'), 'HolidayCalendar');
const SalaryStructureList = lazyPage(() => import('../pages/payroll/salary/SalaryStructureList'), 'SalaryStructureList');
const SalaryStructureForm = lazyPage(() => import('../pages/payroll/salary/SalaryStructureForm'), 'SalaryStructureForm');
const EmployeeSalaryAssignment = lazyPage(() => import('../pages/payroll/salary/EmployeeSalaryAssignment'), 'EmployeeSalaryAssignment');
const SalaryProcessing = lazyPage(() => import('../pages/payroll/salary/SalaryProcessing'), 'SalaryProcessing');
const PayrollRunDetails = lazyPage(() => import('../pages/payroll/salary/PayrollRunDetails'), 'PayrollRunDetails');
const PayslipList = lazyPage(() => import('../pages/payroll/payslips/PayslipList'), 'PayslipList');
const PayslipDetails = lazyPage(() => import('../pages/payroll/payslips/PayslipDetails'), 'PayslipDetails');
const PayrollReports = lazyPage(() => import('../pages/payroll/reports/PayrollReports'), 'PayrollReports');
const AccountsDashboard = lazyPage(() => import('../pages/accounts/dashboard/AccountsDashboard'), 'AccountsDashboard');
const VoucherList = lazyPage(() => import('../pages/accounts/vouchers/VoucherList'), 'VoucherList');
const VoucherDetails = lazyPage(() => import('../pages/accounts/vouchers/VoucherDetails'), 'VoucherDetails');
const CashReceiptList = lazyPage(() => import('../pages/accounts/vouchers/cash-receipts/CashReceiptList'), 'CashReceiptList');
const CashReceiptForm = lazyPage(() => import('../pages/accounts/vouchers/cash-receipts/CashReceiptForm'), 'CashReceiptForm');
const BankDepositList = lazyPage(() => import('../pages/accounts/vouchers/bank-deposits/BankDepositList'), 'BankDepositList');
const BankDepositForm = lazyPage(() => import('../pages/accounts/vouchers/bank-deposits/BankDepositForm'), 'BankDepositForm');
const CashPaymentList = lazyPage(() => import('../pages/accounts/vouchers/cash-payments/CashPaymentList'), 'CashPaymentList');
const CashPaymentForm = lazyPage(() => import('../pages/accounts/vouchers/cash-payments/CashPaymentForm'), 'CashPaymentForm');
const BankPaymentList = lazyPage(() => import('../pages/accounts/vouchers/bank-payments/BankPaymentList'), 'BankPaymentList');
const BankPaymentForm = lazyPage(() => import('../pages/accounts/vouchers/bank-payments/BankPaymentForm'), 'BankPaymentForm');
const BankBook = lazyPage(() => import('../pages/accounts/financial-reports/BankBook'), 'BankBook');
const CashBook = lazyPage(() => import('../pages/accounts/financial-reports/CashBook'), 'CashBook');
const DayBook = lazyPage(() => import('../pages/accounts/financial-reports/DayBook'), 'DayBook');
const TrialBalance = lazyPage(() => import('../pages/accounts/financial-reports/TrialBalance'), 'TrialBalance');
const ProfitAndLoss = lazyPage(() => import('../pages/accounts/financial-reports/ProfitAndLoss'), 'ProfitAndLoss');
const BalanceSheet = lazyPage(() => import('../pages/accounts/financial-reports/BalanceSheet'), 'BalanceSheet');
const BankReconciliation = lazyPage(() => import('../pages/accounts/financial-reports/BankReconciliation'), 'BankReconciliation');
const AccountsLedger = lazyPage(() => import('../pages/accounts/ledgers/AccountsLedger'), 'AccountsLedger');
const GroupAccountsLedger = lazyPage(() => import('../pages/accounts/ledgers/GroupAccountsLedger'), 'GroupAccountsLedger');
const GSTRegisterPrintMedia = lazyPage(() => import('../pages/accounts/registers/GSTRegisterPrintMedia'), 'GSTRegisterPrintMedia');
const GSTRegisterElectronicMedia = lazyPage(() => import('../pages/accounts/registers/GSTRegisterElectronicMedia'), 'GSTRegisterElectronicMedia');
const AccountsMastersDashboard = lazyPage(() => import('../pages/accounts/masters/AccountsMastersDashboard'), 'AccountsMastersDashboard');
const AccountGroupsList = lazyPage(() => import('../pages/accounts/masters/account-groups/AccountGroupsList'), 'AccountGroupsList');
const AccountGroupForm = lazyPage(() => import('../pages/accounts/masters/account-groups/AccountGroupForm'), 'AccountGroupForm');
const AccountsList = lazyPage(() => import('../pages/accounts/masters/accounts/AccountsList'), 'AccountsList');
const AccountForm = lazyPage(() => import('../pages/accounts/masters/accounts/AccountForm'), 'AccountForm');
const AccountDetails = lazyPage(() => import('../pages/accounts/masters/accounts/AccountDetails'), 'AccountDetails');
const GSTINUpdation = lazyPage(() => import('../pages/accounts/masters/gstin-updation/GSTINUpdation'), 'GSTINUpdation');
const GSTINUpdateHistory = lazyPage(() => import('../pages/accounts/masters/gstin-updation/GSTINUpdateHistory'), 'GSTINUpdateHistory');
const CountriesList = lazyPage(() => import('../pages/admin/places/countries/CountriesList'), 'CountriesList');
const CountryForm = lazyPage(() => import('../pages/admin/places/countries/CountryForm'), 'CountryForm');
const StatesList = lazyPage(() => import('../pages/admin/places/states/StatesList'), 'StatesList');
const StateForm = lazyPage(() => import('../pages/admin/places/states/StateForm'), 'StateForm');
const DistrictsList = lazyPage(() => import('../pages/admin/places/districts/DistrictsList'), 'DistrictsList');
const DistrictForm = lazyPage(() => import('../pages/admin/places/districts/DistrictForm'), 'DistrictForm');
const CitiesList = lazyPage(() => import('../pages/admin/places/cities/CitiesList'), 'CitiesList');
const CityForm = lazyPage(() => import('../pages/admin/places/cities/CityForm'), 'CityForm');
const AreasList = lazyPage(() => import('../pages/admin/places/areas/AreasList'), 'AreasList');
const AreaForm = lazyPage(() => import('../pages/admin/places/areas/AreaForm'), 'AreaForm');
const DocumentPreviewPage = lazyPage(() => import('../pages/documents/DocumentPreviewPage'), 'DocumentPreviewPage');
const DocumentSettings = lazyPage(() => import('../pages/settings/documents/DocumentSettings'), 'DocumentSettings');
const BranchesList = lazyPage(() => import('../pages/administration/branches/BranchesList'), 'BranchesList');
const BranchForm = lazyPage(() => import('../pages/administration/branches/BranchForm'), 'BranchForm');
const UsersList = lazyPage(() => import('../pages/admin/users/UsersList'), 'UsersList');
const UserForm = lazyPage(() => import('../pages/admin/users/UserForm'), 'UserForm');
const UserDetails = lazyPage(() => import('../pages/admin/users/UserDetails'), 'UserDetails');
const RolesPermissions = lazyPage(() => import('../pages/admin/users/RolesPermissions'), 'RolesPermissions');
const MyProfile = lazyPage(() => import('../pages/auth/MyProfile'), 'MyProfile');
const EditProfile = lazyPage(() => import('../pages/auth/EditProfile'), 'EditProfile');
const ForcePasswordChange = lazyPage(() => import('../pages/auth/ForcePasswordChange'), 'ForcePasswordChange');
const NotFoundPage = lazyPage(() => import('../pages/system/NotFoundPage'), 'NotFoundPage');

function ProtectedRoute({
  children,
  requireCompany = true,
  requiredPermission = '',
  allowDuringPasswordChange = false,
}) {
  const { isAuthenticated, authInitialized, hasPermission, mustChangePassword } = useAuth();
  const { hasCompanySelected } = useCompany();

  if (!authInitialized) {
    return <PageLoader label="Verifying session..." />;
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  if (mustChangePassword && !allowDuringPasswordChange) {
    return <Navigate to="/force-password-change" replace />;
  }
  if (requireCompany && !hasCompanySelected) {
    return <Navigate to="/company-selection" replace />;
  }
  if (requiredPermission && !hasPermission(requiredPermission)) {
    return (
      <AccessDenied
        title="Access Denied"
        message="You do not have permission to access this screen. Contact your administrator if you need access."
        fallbackPath={requireCompany && hasPermission('viewDashboard') ? '/dashboard' : '/company-selection'}
        fallbackLabel={requireCompany && hasPermission('viewDashboard') ? 'Go to Dashboard' : 'Company Selection'}
      />
    );
  }
  return children;
}

function ModulePermissionOutlet({ permission }) {
  const { hasPermission } = useAuth();
  if (permission && !hasPermission(permission)) {
    return (
      <AccessDenied
        title="Module Access Denied"
        message="This module is not permitted for your assigned role and permissions."
        fallbackPath={hasPermission('viewDashboard') ? '/dashboard' : '/company-selection'}
        fallbackLabel={hasPermission('viewDashboard') ? 'Go to Dashboard' : 'Company Selection'}
      />
    );
  }
  return <Outlet />;
}

function PublicLoginRoute({ children }) {
  const { isAuthenticated, authInitialized, mustChangePassword } = useAuth();
  const { hasCompanySelected } = useCompany();

  if (!authInitialized) {
    return <PageLoader label="Checking session..." />;
  }
  if (isAuthenticated && mustChangePassword) {
    return <Navigate to="/force-password-change" replace />;
  }
  if (isAuthenticated && hasCompanySelected) {
    return <Navigate to="/dashboard" replace />;
  }
  if (isAuthenticated) {
    return <Navigate to="/company-selection" replace />;
  }
  return children;
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Suspense fallback={<PageLoader label="Preparing workspace..." />}>
        <Routes>
          <Route
            path="/login"
            element={
              <PublicLoginRoute>
                <Login />
              </PublicLoginRoute>
            }
          />
          <Route
            path="/forgot-password"
            element={
              <PublicLoginRoute>
                <ForgotPassword />
              </PublicLoginRoute>
            }
          />
          <Route
            path="/reset-password"
            element={
              <PublicLoginRoute>
                <ResetPassword />
              </PublicLoginRoute>
            }
          />
          <Route
            path="/force-password-change"
            element={
              <ProtectedRoute requireCompany={false} allowDuringPasswordChange>
                <ForcePasswordChange />
              </ProtectedRoute>
            }
          />
          <Route
            path="/company-selection"
            element={
              <ProtectedRoute requireCompany={false}>
                <CompanySelection />
              </ProtectedRoute>
            }
          />
          <Route
            path="/company-selection/add"
            element={
              <ProtectedRoute requireCompany={false} requiredPermission="createCompany">
                <AddCompany mode="create" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/company-selection/company/:companyId"
            element={
              <ProtectedRoute requireCompany={false} requiredPermission="viewCompany">
                <CompanyDetails />
              </ProtectedRoute>
            }
          />
          <Route
            path="/company-selection/company/:companyId/edit"
            element={
              <ProtectedRoute requireCompany={false} requiredPermission="editCompany">
                <AddCompany mode="edit" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/company-selection/company/:companyId/branches"
            element={
              <ProtectedRoute requireCompany={false} requiredPermission="manageBranches">
                <CompanyBranchesShell view="list" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/company-selection/company/:companyId/branches/new"
            element={
              <ProtectedRoute requireCompany={false} requiredPermission="manageBranches">
                <CompanyBranchesShell view="form" formMode="create" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/company-selection/company/:companyId/branches/:id"
            element={
              <ProtectedRoute requireCompany={false} requiredPermission="manageBranches">
                <CompanyBranchesShell view="form" formMode="view" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/company-selection/company/:companyId/branches/:id/edit"
            element={
              <ProtectedRoute requireCompany={false} requiredPermission="manageBranches">
                <CompanyBranchesShell view="form" formMode="edit" />
              </ProtectedRoute>
            }
          />

          <Route
            element={
              <ProtectedRoute>
                <MainLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/favorites" element={<Favorites />} />

            {/* Module Default Redirects */}
            <Route path="/profile" element={<MyProfile />} />
            <Route path="/profile/edit" element={<EditProfile />} />

            <Route path="/billing" element={<Navigate to="/billing/order-forms/print" replace />} />
            <Route path="/admin" element={<Navigate to="/admin/users" replace />} />

            <Route element={<ModulePermissionOutlet permission="viewBilling" />}>
            <Route path="/billing/order-forms" element={<Navigate to="/billing/order-forms/print" replace />} />
            <Route path="/billing/order-forms/print" element={<PrintOrdersList />} />
            <Route path="/billing/order-forms/print/create" element={<PrintOrderForm />} />
            <Route path="/billing/order-forms/print/:id" element={<PrintOrderDetails />} />
            <Route path="/billing/order-forms/print/:id/edit" element={<PrintOrderForm />} />
            <Route path="/billing/order-forms/electronic" element={<ElectronicOrdersList />} />
            <Route path="/billing/order-forms/electronic/create" element={<ElectronicOrderForm />} />
            <Route path="/billing/order-forms/electronic/:id" element={<ElectronicOrderDetails />} />
            <Route path="/billing/order-forms/electronic/:id/edit" element={<ElectronicOrderForm />} />
            <Route path="/billing/order-forms/print-media" element={<Navigate to="/billing/order-forms/print" replace />} />
            <Route path="/billing/order-forms/print-media/create" element={<Navigate to="/billing/order-forms/print/create" replace />} />
            <Route path="/billing/order-forms/electronic-media" element={<Navigate to="/billing/order-forms/electronic" replace />} />
            <Route path="/billing/order-forms/electronic-media/create" element={<Navigate to="/billing/order-forms/electronic/create" replace />} />
            <Route path="/billing/release-orders" element={<Navigate to="/billing/release-orders/print" replace />} />
            <Route path="/billing/release-orders/print" element={<PrintROList />} />
            <Route path="/billing/release-orders/print/create" element={<PrintROForm />} />
            <Route path="/billing/release-orders/print/:id" element={<PrintRODetails />} />
            <Route path="/billing/release-orders/print/:id/edit" element={<PrintROForm />} />
            <Route path="/billing/release-orders/electronic" element={<ElectronicROList />} />
            <Route path="/billing/release-orders/electronic/create" element={<ElectronicROForm />} />
            <Route path="/billing/release-orders/electronic/:id" element={<ElectronicRODetails />} />
            <Route path="/billing/release-orders/electronic/:id/edit" element={<ElectronicROForm />} />
            <Route path="/billing/release-orders/diary-print" element={<PrintMediaDiary />} />
            <Route path="/billing/release-orders/diary-electronic" element={<ElectronicMediaDiary />} />
            <Route path="/billing/release-orders/print-ro-diary" element={<PrintRODiaryReport />} />
            <Route path="/billing/release-orders/electronic-ro-diary" element={<ElectronicRODiaryReport />} />
            <Route path="/billing/release-orders/electronic-register" element={<ElectronicRORegister />} />
            {/* Section 24 alias paths */}
            <Route path="/billing/release-orders/print-media" element={<Navigate to="/billing/release-orders/print" replace />} />
            <Route path="/billing/release-orders/print-media/create" element={<Navigate to="/billing/release-orders/print/create" replace />} />
            <Route path="/billing/release-orders/electronic-media" element={<Navigate to="/billing/release-orders/electronic" replace />} />
            <Route path="/billing/release-orders/electronic-media/create" element={<Navigate to="/billing/release-orders/electronic/create" replace />} />
            <Route path="/billing/release-orders/diary/print-media" element={<Navigate to="/billing/release-orders/diary-print" replace />} />
            <Route path="/billing/release-orders/diary/electronic-media" element={<Navigate to="/billing/release-orders/diary-electronic" replace />} />
            <Route path="/billing/release-orders/reports/print-ro-diary" element={<Navigate to="/billing/release-orders/print-ro-diary" replace />} />
            <Route path="/billing/release-orders/reports/electronic-ro-diary" element={<Navigate to="/billing/release-orders/electronic-ro-diary" replace />} />
            <Route path="/billing/release-orders/reports/electronic-ro-register" element={<Navigate to="/billing/release-orders/electronic-register" replace />} />
            <Route path="/billing/client-bills" element={<Navigate to="/billing/client-bills/print" replace />} />
            <Route path="/billing/client-bills/print" element={<PrintClientBillsList />} />
            <Route path="/billing/client-bills/print/create" element={<PrintClientBillForm />} />
            <Route path="/billing/client-bills/print/:id" element={<PrintClientBillDetails />} />
            <Route path="/billing/client-bills/print/:id/edit" element={<PrintClientBillForm />} />
            <Route path="/billing/client-bills/electronic" element={<ElectronicClientBillsList />} />
            <Route path="/billing/client-bills/electronic/create" element={<ElectronicClientBillForm />} />
            <Route path="/billing/client-bills/electronic/:id" element={<ElectronicClientBillDetails />} />
            <Route path="/billing/client-bills/electronic/:id/edit" element={<ElectronicClientBillForm />} />
            <Route path="/billing/client-bills/print-bills-for-client" element={<PrintBillsForClient />} />
            <Route path="/billing/client-bills/print-pending" element={<PrintClientBillsPending />} />
            <Route path="/billing/client-bills/electronic-pending" element={<ElectronicClientBillsPending />} />
            {/* Section 28 alias paths */}
            <Route path="/billing/client-bills/print-media" element={<Navigate to="/billing/client-bills/print" replace />} />
            <Route path="/billing/client-bills/print-media/create" element={<Navigate to="/billing/client-bills/print/create" replace />} />
            <Route path="/billing/client-bills/electronic-media" element={<Navigate to="/billing/client-bills/electronic" replace />} />
            <Route path="/billing/client-bills/electronic-media/create" element={<Navigate to="/billing/client-bills/electronic/create" replace />} />
            <Route path="/billing/client-bills/reports/print-bills-for-client" element={<Navigate to="/billing/client-bills/print-bills-for-client" replace />} />
            <Route path="/billing/client-bills/reports/print-bills-pending" element={<Navigate to="/billing/client-bills/print-pending" replace />} />
            <Route path="/billing/client-bills/reports/electronic-bills-pending" element={<Navigate to="/billing/client-bills/electronic-pending" replace />} />
            <Route path="/billing/publisher-bills" element={<Navigate to="/billing/publisher-bills/print" replace />} />
            <Route path="/billing/publisher-bills/print" element={<PublisherBillsList />} />
            <Route path="/billing/publisher-bills/print/create" element={<PublisherBillForm />} />
            <Route path="/billing/publisher-bills/print/:id" element={<PublisherBillDetails />} />
            <Route path="/billing/publisher-bills/print/:id/edit" element={<PublisherBillForm />} />
            <Route path="/billing/publisher-bills/channel" element={<ChannelBillsList />} />
            <Route path="/billing/publisher-bills/channel/create" element={<ChannelBillForm />} />
            <Route path="/billing/publisher-bills/channel/:id" element={<ChannelBillDetails />} />
            <Route path="/billing/publisher-bills/channel/:id/edit" element={<ChannelBillForm />} />
            <Route path="/billing/publisher-bills/print-pending" element={<PublisherBillsPending />} />
            <Route path="/billing/publisher-bills/print-register" element={<PublisherBillsRegister />} />
            <Route path="/billing/publisher-bills/channel-pending" element={<ChannelBillsPending />} />
            <Route path="/billing/publisher-bills/channel-register" element={<ChannelBillsRegister />} />
            {/* Section 33 alias paths */}
            <Route path="/billing/publisher-bills/print-media" element={<Navigate to="/billing/publisher-bills/print" replace />} />
            <Route path="/billing/publisher-bills/print-media/create" element={<Navigate to="/billing/publisher-bills/print/create" replace />} />
            <Route path="/billing/publisher-bills/electronic-media" element={<Navigate to="/billing/publisher-bills/channel" replace />} />
            <Route path="/billing/publisher-bills/electronic-media/create" element={<Navigate to="/billing/publisher-bills/channel/create" replace />} />
            <Route path="/billing/publisher-bills/reports/publisher-bills-pending" element={<Navigate to="/billing/publisher-bills/print-pending" replace />} />
            <Route path="/billing/publisher-bills/reports/publisher-bills-register" element={<Navigate to="/billing/publisher-bills/print-register" replace />} />
            <Route path="/billing/publisher-bills/reports/channel-bills-pending" element={<Navigate to="/billing/publisher-bills/channel-pending" replace />} />
            <Route path="/billing/publisher-bills/reports/channel-bills-register" element={<Navigate to="/billing/publisher-bills/channel-register" replace />} />
            <Route path="/billing/recovery" element={<Navigate to="/billing/recovery/dashboard" replace />} />
            <Route path="/billing/recovery/dashboard" element={<RecoveryDashboard />} />
            <Route path="/billing/recovery/outstanding-statement" element={<OutstandingStatement />} />
            <Route path="/billing/recovery/clients" element={<ClientOutstandingList />} />
            <Route path="/billing/recovery/clients/:clientId" element={<ClientOutstandingDetails />} />
            <Route path="/billing/recovery/ageing-report" element={<InvoiceAgeingReport />} />
            <Route path="/billing/recovery/follow-ups" element={<CollectionFollowUps />} />
            <Route path="/billing/recovery/follow-ups/:id" element={<CollectionFollowUpDetails />} />
            <Route path="/billing/recovery/collection-history" element={<CollectionHistory />} />
            <Route path="/billing/masters" element={<Navigate to="/billing/masters/publications" replace />} />
            <Route path="/billing/masters/publications" element={<PublicationChannelList />} />
            <Route path="/billing/masters/publications/new" element={<PublicationChannelForm mode="create" />} />
            <Route path="/billing/masters/publications/:id" element={<PublicationChannelForm mode="view" />} />
            <Route path="/billing/masters/publications/:id/edit" element={<PublicationChannelForm mode="edit" />} />
            <Route path="/billing/masters/positions" element={<PositionsList />} />
            <Route path="/billing/masters/positions/new" element={<PositionForm mode="create" />} />
            <Route path="/billing/masters/positions/:id" element={<PositionForm mode="view" />} />
            <Route path="/billing/masters/positions/:id/edit" element={<PositionForm mode="edit" />} />
            <Route path="/billing/masters/editions" element={<EditionsList />} />
            <Route path="/billing/masters/editions/new" element={<EditionForm mode="create" />} />
            <Route path="/billing/masters/editions/:id" element={<EditionForm mode="view" />} />
            <Route path="/billing/masters/editions/:id/edit" element={<EditionForm mode="edit" />} />
            <Route path="/billing/masters/languages" element={<LanguagesList />} />
            <Route path="/billing/masters/languages/new" element={<LanguageForm mode="create" />} />
            <Route path="/billing/masters/languages/:id" element={<LanguageForm mode="view" />} />
            <Route path="/billing/masters/languages/:id/edit" element={<LanguageForm mode="edit" />} />
            </Route>

            <Route element={<ModulePermissionOutlet permission="viewPayroll" />}>
            <Route path="/payroll" element={<PayrollDashboard />} />
            <Route path="/payroll/employees" element={<EmployeeList />} />
            <Route path="/payroll/employees/new" element={<EmployeeForm />} />
            <Route path="/payroll/employees/:id" element={<EmployeeDetails />} />
            <Route path="/payroll/employees/:id/edit" element={<EmployeeForm />} />
            <Route path="/payroll/attendance" element={<Navigate to="/payroll/attendance/daily" replace />} />
            <Route path="/payroll/attendance/daily" element={<DailyAttendance />} />
            <Route path="/payroll/attendance/monthly" element={<MonthlyAttendance />} />
            <Route path="/payroll/attendance/report" element={<AttendanceReport />} />
            <Route path="/payroll/leave" element={<LeaveManagementDashboard />} />
            <Route path="/payroll/leave-management" element={<LeaveManagementDashboard />} />
            <Route path="/payroll/leave-management/optional-holiday-application" element={<OptionalHolidayApplicationForm />} />
            <Route path="/payroll/leave-management/leave-application" element={<LeaveApplicationForm />} />
            <Route path="/payroll/leave-management/optional-holiday-approval" element={<OptionalHolidayApproval />} />
            <Route path="/payroll/leave-management/leave-approval" element={<LeaveApproval />} />
            <Route path="/payroll/leave/applications" element={<LeaveApplicationList />} />
            <Route path="/payroll/leave/apply" element={<LeaveApplicationForm />} />
            <Route path="/payroll/leave/applications/:id/edit" element={<LeaveApplicationForm />} />
            <Route path="/payroll/leave/approvals" element={<LeaveApproval />} />
            <Route path="/payroll/leave/balances" element={<LeaveBalanceReport />} />
            <Route path="/payroll/leave/policies" element={<LeavePolicyList />} />
            <Route path="/payroll/leave/policies/new" element={<LeavePolicyForm />} />
            <Route path="/payroll/leave/policies/:id/edit" element={<LeavePolicyForm />} />
            <Route path="/payroll/optional-holidays" element={<OptionalHolidayApplicationList />} />
            <Route path="/payroll/optional-holidays/apply" element={<OptionalHolidayApplicationForm />} />
            <Route path="/payroll/optional-holidays/approvals" element={<OptionalHolidayApproval />} />
            <Route path="/payroll/holidays" element={<HolidayCalendar />} />
            <Route path="/payroll/salary/structures" element={<SalaryStructureList />} />
            <Route path="/payroll/salary/structures/new" element={<SalaryStructureForm />} />
            <Route path="/payroll/salary/structures/:id/edit" element={<SalaryStructureForm />} />
            <Route path="/payroll/salary/assignments" element={<EmployeeSalaryAssignment />} />
            <Route path="/payroll/salary/process" element={<SalaryProcessing />} />
            <Route path="/payroll/salary/runs/:runId" element={<PayrollRunDetails />} />
            <Route path="/payroll/payslips" element={<PayslipList />} />
            <Route path="/payroll/salary/payslips" element={<Navigate to="/payroll/payslips" replace />} />
            <Route path="/payroll/payslips/:id" element={<PayslipDetails />} />
            <Route path="/payroll/reports" element={<PayrollReports />} />
            </Route>

            <Route element={<ModulePermissionOutlet permission="viewAccounts" />}>
            <Route path="/accounts" element={<AccountsDashboard />} />
            <Route path="/accounts/vouchers" element={<Navigate to="/accounts/vouchers/all" replace />} />
            <Route path="/accounts/vouchers/all" element={<VoucherList />} />
            <Route path="/accounts/vouchers/cash-receipts" element={<CashReceiptList />} />
            <Route path="/accounts/vouchers/cash-receipts/create" element={<CashReceiptForm />} />
            <Route path="/accounts/vouchers/cash-receipts/:id/edit" element={<CashReceiptForm />} />
            <Route path="/accounts/vouchers/bank-deposits" element={<BankDepositList />} />
            <Route path="/accounts/vouchers/bank-deposits/create" element={<BankDepositForm />} />
            <Route path="/accounts/vouchers/bank-deposits/:id/edit" element={<BankDepositForm />} />
            <Route path="/accounts/vouchers/cash-payments" element={<CashPaymentList />} />
            <Route path="/accounts/vouchers/cash-payments/create" element={<CashPaymentForm />} />
            <Route path="/accounts/vouchers/cash-payments/:id/edit" element={<CashPaymentForm />} />
            <Route path="/accounts/vouchers/bank-payments" element={<BankPaymentList />} />
            <Route path="/accounts/vouchers/bank-payments/create" element={<BankPaymentForm />} />
            <Route path="/accounts/vouchers/bank-payments/:id/edit" element={<BankPaymentForm />} />
            <Route path="/accounts/vouchers/:id" element={<VoucherDetails />} />

            <Route path="/accounts/financial-reports" element={<Navigate to="/accounts/reports/bank-book" replace />} />
            <Route path="/accounts/reports" element={<Navigate to="/accounts/reports/bank-book" replace />} />
            <Route path="/accounts/financial-reports/bank-book" element={<BankBook />} />
            <Route path="/accounts/reports/bank-book" element={<BankBook />} />
            <Route path="/accounts/reports/cash-book" element={<CashBook />} />
            <Route path="/accounts/reports/day-book" element={<DayBook />} />
            <Route path="/accounts/reports/trial-balance" element={<TrialBalance />} />
            <Route path="/accounts/reports/profit-and-loss" element={<ProfitAndLoss />} />
            <Route path="/accounts/reports/balance-sheet" element={<BalanceSheet />} />
            <Route path="/accounts/reports/bank-reconciliation" element={<BankReconciliation />} />

            <Route path="/accounts/ledgers" element={<Navigate to="/accounts/ledgers/accounts-ledger" replace />} />
            <Route path="/accounts/ledgers/accounts-ledger" element={<AccountsLedger />} />
            <Route path="/accounts/ledgers/group-ledger" element={<GroupAccountsLedger />} />

            <Route path="/accounts/registers" element={<Navigate to="/accounts/registers/gst-print-media" replace />} />
            <Route path="/accounts/registers/gst-print" element={<GSTRegisterPrintMedia />} />
            <Route path="/accounts/registers/gst-print-media" element={<GSTRegisterPrintMedia />} />
            <Route path="/accounts/registers/gst-electronic" element={<GSTRegisterElectronicMedia />} />
            <Route path="/accounts/registers/gst-electronic-media" element={<GSTRegisterElectronicMedia />} />

            <Route path="/accounts/masters" element={<AccountsMastersDashboard />} />
            <Route path="/accounts/masters/account-groups" element={<AccountGroupsList />} />
            <Route path="/accounts/masters/account-groups/new" element={<AccountGroupForm mode="create" />} />
            <Route path="/accounts/masters/account-groups/:id" element={<AccountGroupForm mode="view" />} />
            <Route path="/accounts/masters/account-groups/:id/edit" element={<AccountGroupForm mode="edit" />} />
            <Route path="/accounts/masters/accounts" element={<AccountsList />} />
            <Route path="/accounts/masters/accounts/new" element={<AccountForm mode="create" />} />
            <Route path="/accounts/masters/accounts/:id" element={<AccountDetails />} />
            <Route path="/accounts/masters/accounts/:id/edit" element={<AccountForm mode="edit" />} />
            <Route path="/accounts/masters/gstin-updation" element={<GSTINUpdation />} />
            <Route path="/accounts/masters/gstin-history" element={<GSTINUpdateHistory />} />
            </Route>

            {/* User Management & Roles (RBAC) */}
            <Route
              path="/admin/users"
              element={
                <ProtectedRoute requiredPermission="viewUsers">
                  <UsersList />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/users/new"
              element={
                <ProtectedRoute requiredPermission="createUser">
                  <UserForm mode="create" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/users/:userId"
              element={
                <ProtectedRoute requiredPermission="viewUsers">
                  <UserDetails />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/users/:userId/edit"
              element={
                <ProtectedRoute requiredPermission="editUser">
                  <UserForm mode="edit" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/roles"
              element={
                <ProtectedRoute requiredPermission="manageRoles">
                  <RolesPermissions />
                </ProtectedRoute>
              }
            />

            <Route
              path="/admin/branches"
              element={
                <ProtectedRoute requiredPermission="manageBranches">
                  <BranchesList />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/branches/new"
              element={
                <ProtectedRoute requiredPermission="manageBranches">
                  <BranchForm mode="create" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/branches/:id"
              element={
                <ProtectedRoute requiredPermission="manageBranches">
                  <BranchForm mode="view" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/branches/:id/edit"
              element={
                <ProtectedRoute requiredPermission="manageBranches">
                  <BranchForm mode="edit" />
                </ProtectedRoute>
              }
            />
            <Route element={<ModulePermissionOutlet permission="managePlaces" />}>
            <Route path="/admin/places" element={<Navigate to="/admin/places/countries" replace />} />
            <Route path="/admin/places/countries" element={<CountriesList />} />
            <Route path="/admin/places/countries/new" element={<CountryForm mode="create" />} />
            <Route path="/admin/places/countries/:id" element={<CountryForm mode="view" />} />
            <Route path="/admin/places/countries/:id/edit" element={<CountryForm mode="edit" />} />
            <Route path="/admin/places/states" element={<StatesList />} />
            <Route path="/admin/places/states/new" element={<StateForm mode="create" />} />
            <Route path="/admin/places/states/:id" element={<StateForm mode="view" />} />
            <Route path="/admin/places/states/:id/edit" element={<StateForm mode="edit" />} />
            <Route path="/admin/places/districts" element={<DistrictsList />} />
            <Route path="/admin/places/districts/new" element={<DistrictForm mode="create" />} />
            <Route path="/admin/places/districts/:id" element={<DistrictForm mode="view" />} />
            <Route path="/admin/places/districts/:id/edit" element={<DistrictForm mode="edit" />} />
            <Route path="/admin/places/cities" element={<CitiesList />} />
            <Route path="/admin/places/cities/new" element={<CityForm mode="create" />} />
            <Route path="/admin/places/cities/:id" element={<CityForm mode="view" />} />
            <Route path="/admin/places/cities/:id/edit" element={<CityForm mode="edit" />} />
            <Route path="/admin/places/areas" element={<AreasList />} />
            <Route path="/admin/places/areas/new" element={<AreaForm mode="create" />} />
            <Route path="/admin/places/areas/:id" element={<AreaForm mode="view" />} />
            <Route path="/admin/places/areas/:id/edit" element={<AreaForm mode="edit" />} />
            </Route>

            {/* Phase 12 Canonical Document Viewer & Settings */}
            <Route
              path="/documents/:documentType/:documentId"
              element={
                <ProtectedRoute requiredPermission="viewDocuments">
                  <DocumentPreviewPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/settings/documents"
              element={
                <ProtectedRoute requiredPermission="manageSettings">
                  <DocumentSettings />
                </ProtectedRoute>
              }
            />
            <Route
              path="/settings/documents/preview"
              element={
                <ProtectedRoute requiredPermission="manageSettings">
                  <DocumentSettings initialTab="preview" />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<NotFoundPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default AppRouter;
