import React from 'react';
import { Navigate, createBrowserRouter, useParams } from 'react-router';

import Loadable, { lazyWithChunkReload } from '../layouts/full/shared/loadable/Loadable';
import ChunkLoadErrorElement from '../components/ChunkLoadErrorElement';
import RequireAdmin from '../components/auth/RequireAdmin';
import RequirePermission from '../components/auth/RequirePermission';
import GuestOnly from '../components/auth/GuestOnly';
import RequireQuotationPoEditor from '../components/auth/RequireQuotationPoEditor';
import RequireWorkOrderCreator from '../components/auth/RequireWorkOrderCreator';
import RequireInvoiceGenerator from '../components/auth/RequireInvoiceGenerator';
import RequireDealViewAccess from '../components/auth/RequireDealViewAccess';
import RequireNotDriver from '../components/auth/RequireNotDriver';
import ProtectedRoute from '../components/auth/ProtectedRoute';

/* ***Layouts**** */
const FullLayout = Loadable(lazyWithChunkReload(() => import('../layouts/full/FullLayout')));
const BlankLayout = Loadable(lazyWithChunkReload(() => import('../layouts/blank/BlankLayout')));

/* ****ERP Pages***** */
const Dashboard = Loadable(lazyWithChunkReload(() => import('../views/erp/dashboard/DashboardRouter')));
const ContactList = Loadable(lazyWithChunkReload(() => import('../views/erp/contacts/ContactList')));
const ContactForm = Loadable(lazyWithChunkReload(() => import('../views/erp/contacts/ContactForm')));
const CompanyList = Loadable(lazyWithChunkReload(() => import('../views/erp/companies/CompanyList')));
const CompanyForm = Loadable(lazyWithChunkReload(() => import('../views/erp/companies/CompanyForm')));
const CompanyView = Loadable(lazyWithChunkReload(() => import('../views/erp/companies/CompanyView')));
const SupplierList = Loadable(lazyWithChunkReload(() => import('../views/erp/suppliers/SupplierList')));
const SupplierForm = Loadable(lazyWithChunkReload(() => import('../views/erp/suppliers/SupplierForm')));
const SupplierView = Loadable(lazyWithChunkReload(() => import('../views/erp/suppliers/SupplierView')));
const LeadList = Loadable(lazyWithChunkReload(() => import('../views/erp/leads/LeadList')));
const LeadForm = Loadable(lazyWithChunkReload(() => import('../views/erp/leads/LeadForm')));
const ProductList = Loadable(lazyWithChunkReload(() => import('../views/erp/products/ProductList')));
const ProductForm = Loadable(lazyWithChunkReload(() => import('../views/erp/products/ProductForm')));
const DealList = Loadable(lazyWithChunkReload(() => import('../views/erp/deals/DealList')));
const DealForm = Loadable(lazyWithChunkReload(() => import('../views/erp/deals/DealForm')));
const DealView = Loadable(lazyWithChunkReload(() => import('../views/erp/deals/DealView')));
const TermsList = Loadable(lazyWithChunkReload(() => import('../views/erp/terms/TermsList')));
const TermsForm = Loadable(lazyWithChunkReload(() => import('../views/erp/terms/TermsForm')));
const QuotationList = Loadable(lazyWithChunkReload(() => import('../views/erp/quotations/QuotationList')));
const QuotationForm = Loadable(lazyWithChunkReload(() => import('../views/erp/quotations/QuotationForm')));
const QuotationView = Loadable(lazyWithChunkReload(() => import('../views/erp/quotations/QuotationView')));
const ProformaInvoiceList = Loadable(lazyWithChunkReload(() => import('../views/erp/proforma-invoices/ProformaInvoiceList')));
const ProformaInvoiceCreate = Loadable(lazyWithChunkReload(() => import('../views/erp/proforma-invoices/ProformaInvoiceCreate')));
const ProformaInvoiceView = Loadable(lazyWithChunkReload(() => import('../views/erp/proforma-invoices/ProformaInvoiceView')));
const TaxInvoiceList = Loadable(lazyWithChunkReload(() => import('../views/erp/tax-invoices/TaxInvoiceList')));
const TaxInvoiceCreate = Loadable(lazyWithChunkReload(() => import('../views/erp/tax-invoices/TaxInvoiceCreate')));
const TaxInvoiceView = Loadable(lazyWithChunkReload(() => import('../views/erp/tax-invoices/TaxInvoiceView')));
const AccountsWorkOrderList = Loadable(lazyWithChunkReload(() => import('../views/erp/accounts/AccountsWorkOrderList')));
const AccountsWorkOrderView = Loadable(lazyWithChunkReload(() => import('../views/erp/accounts/AccountsWorkOrderView')));
const ExpensesList = Loadable(lazyWithChunkReload(() => import('../views/erp/accounts/ExpensesList')));
const ExpenseCreate = Loadable(lazyWithChunkReload(() => import('../views/erp/accounts/ExpenseCreate')));
const ReceivablesList = Loadable(lazyWithChunkReload(() => import('../views/erp/receivables/ReceivablesList')));
const ReceivePaymentView = Loadable(lazyWithChunkReload(() => import('../views/erp/receivables/ReceivePaymentView')));
const AgingSummaryView = Loadable(lazyWithChunkReload(() => import('../views/erp/receivables/AgingSummaryView')));
const UnappliedCreditsView = Loadable(lazyWithChunkReload(() => import('../views/erp/receivables/UnappliedCreditsView')));
const StatementOfAccountView = Loadable(lazyWithChunkReload(() => import('../views/erp/receivables/StatementOfAccountView')));
const PayablesList = Loadable(lazyWithChunkReload(() => import('../views/erp/payables/PayablesList')));
const VendorBills = Loadable(lazyWithChunkReload(() => import('../views/erp/payables/VendorBills')));
const CreditNoteList = Loadable(lazyWithChunkReload(() => import('../views/erp/tax-invoices/CreditNoteList')));
const CashBankTransfers = Loadable(lazyWithChunkReload(() => import('../views/erp/cash-bank/Transfers')));
const BankReconciliation = Loadable(lazyWithChunkReload(() => import('../views/erp/cash-bank/BankReconciliation')));
const ReconciliationReport = Loadable(lazyWithChunkReload(() => import('../views/erp/cash-bank/ReconciliationReport')));
const DebitNoteList = Loadable(lazyWithChunkReload(() => import('../views/erp/payables/DebitNoteList')));
const DebitNoteView = Loadable(lazyWithChunkReload(() => import('../views/erp/payables/DebitNoteView')));
const SupplierAdvances = Loadable(lazyWithChunkReload(() => import('../views/erp/payables/SupplierAdvances')));
const SupplierPayables = Loadable(lazyWithChunkReload(() => import('../views/erp/payables/SupplierPayables')));
const SupplierStatement = Loadable(lazyWithChunkReload(() => import('../views/erp/suppliers/SupplierStatement')));
const PayablesAgingSummaryView = Loadable(lazyWithChunkReload(() => import('../views/erp/payables/PayablesAgingSummaryView')));
const PurchasePaymentReceiptsList = Loadable(lazyWithChunkReload(() => import('../views/erp/payables/PurchasePaymentReceiptsList')));
const PurchasePaymentReceiptView = Loadable(lazyWithChunkReload(() => import('../views/erp/payables/PurchasePaymentReceiptView')));
const PurchaseOrderForm = Loadable(lazyWithChunkReload(() => import('../views/erp/purchase-orders/PurchaseOrderForm')));
const PurchaseOrderView = Loadable(lazyWithChunkReload(() => import('../views/erp/purchase-orders/PurchaseOrderView')));
const ClientPurchaseQuotationList = Loadable(lazyWithChunkReload(() => import('../views/erp/purchase-orders/ClientPurchaseQuotationList')));
const VendorPurchaseQuotationList = Loadable(lazyWithChunkReload(() => import('../views/erp/purchase-orders/VendorPurchaseQuotationList')));
const ClientPurchaseOrderList = Loadable(lazyWithChunkReload(() => import('../views/erp/purchase-orders/ClientPurchaseOrderList')));
const AccountsPurchaseOrderList = Loadable(lazyWithChunkReload(() => import('../views/erp/purchase-orders/AccountsPurchaseOrderList')));
const SupplierPurchaseOrderList = Loadable(lazyWithChunkReload(() => import('../views/erp/purchase-orders/SupplierPurchaseOrderList')));
const RoleList = Loadable(lazyWithChunkReload(() => import('../views/erp/roles/RoleList')));
const RoleForm = Loadable(lazyWithChunkReload(() => import('../views/erp/roles/RoleForm')));
const UserList = Loadable(lazyWithChunkReload(() => import('../views/erp/users/UserList')));
const UserForm = Loadable(lazyWithChunkReload(() => import('../views/erp/users/UserForm')));
const InspectionRequestList = Loadable(lazyWithChunkReload(() => import('../views/erp/inspection-requests/InspectionRequestList')));
const InspectionRequestView = Loadable(lazyWithChunkReload(() => import('../views/erp/inspection-requests/InspectionRequestView')));
const WorkOrderList = Loadable(lazyWithChunkReload(() => import('../views/erp/work-orders/WorkOrderList')));
const WorkOrderForm = Loadable(lazyWithChunkReload(() => import('../views/erp/work-orders/WorkOrderForm')));
const WorkOrderView = Loadable(lazyWithChunkReload(() => import('../views/erp/work-orders/WorkOrderView')));
const CompanySettings = Loadable(lazyWithChunkReload(() => import('../views/erp/settings/CompanySettings')));
const DropdownManager = Loadable(lazyWithChunkReload(() => import('../views/erp/settings/DropdownManager')));
const ChangePassword = Loadable(lazyWithChunkReload(() => import('../views/erp/account/ChangePassword')));
const MySignature = Loadable(lazyWithChunkReload(() => import('../views/erp/account/MySignature')));
const FiscalYearManager = Loadable(lazyWithChunkReload(() => import('../views/erp/reports/FiscalYearManager')));
const ChartOfAccountsList = Loadable(lazyWithChunkReload(() => import('../views/erp/reports/ChartOfAccountsList')));
const OpeningBalancesForm = Loadable(lazyWithChunkReload(() => import('../views/erp/reports/OpeningBalancesForm')));
const JournalList = Loadable(lazyWithChunkReload(() => import('../views/erp/reports/JournalList')));
const JournalEntryView = Loadable(lazyWithChunkReload(() => import('../views/erp/reports/JournalEntryView')));
const JournalEntryCreate = Loadable(lazyWithChunkReload(() => import('../views/erp/reports/JournalEntryCreate')));
const GeneralLedgerView = Loadable(lazyWithChunkReload(() => import('../views/erp/reports/GeneralLedgerView')));
const DriverPickupTaskView = Loadable(lazyWithChunkReload(() => import('../views/erp/driver/DriverPickupTaskView')));
const GrnList = Loadable(lazyWithChunkReload(() => import('../views/erp/grn/GrnList')));
const GrnForm = Loadable(lazyWithChunkReload(() => import('../views/erp/grn/GrnForm')));
const GrnView = Loadable(lazyWithChunkReload(() => import('../views/erp/grn/GrnView')));
const OutboundList = Loadable(lazyWithChunkReload(() => import('../views/erp/outbound/OutboundList')));
const OutboundCreate = Loadable(lazyWithChunkReload(() => import('../views/erp/outbound/OutboundCreate')));
const OutboundView = Loadable(lazyWithChunkReload(() => import('../views/erp/outbound/OutboundView')));
const RegisterList = Loadable(lazyWithChunkReload(() => import('../views/erp/registers/RegisterList')));
const PickupReport = Loadable(lazyWithChunkReload(() => import('../views/erp/operations/PickupReport')));
const InventoryList = Loadable(lazyWithChunkReload(() => import('../views/erp/grn/InventoryList')));
const WarehouseTracking = Loadable(lazyWithChunkReload(() => import('../views/erp/warehouse/WarehouseTracking')));
const InventoryDashboard = Loadable(lazyWithChunkReload(() => import('../views/erp/warehouse/InventoryDashboard')));
const WarehouseBatchView = Loadable(lazyWithChunkReload(() => import('../views/erp/warehouse/WarehouseBatchView')));
const AssetList = Loadable(lazyWithChunkReload(() => import('../views/erp/assets/AssetList')));
const AssetView = Loadable(lazyWithChunkReload(() => import('../views/erp/assets/AssetView')));
const FleetDashboard = Loadable(lazyWithChunkReload(() => import('../views/erp/fleet/FleetDashboard')));
const VehicleList = Loadable(lazyWithChunkReload(() => import('../views/erp/fleet/VehicleList')));
const VehicleView = Loadable(lazyWithChunkReload(() => import('../views/erp/fleet/VehicleView')));
const TripBoard = Loadable(lazyWithChunkReload(() => import('../views/erp/fleet/TripBoard')));
const FuelPage = Loadable(lazyWithChunkReload(() => import('../views/erp/fleet/FuelPage')));
const MaintenancePage = Loadable(lazyWithChunkReload(() => import('../views/erp/fleet/MaintenancePage')));
const FleetCosts = Loadable(lazyWithChunkReload(() => import('../views/erp/fleet/FleetCosts')));
const FleetDrivers = Loadable(lazyWithChunkReload(() => import('../views/erp/fleet/FleetDrivers')));
const FleetCostsApproval = Loadable(lazyWithChunkReload(() => import('../views/erp/accounts/FleetCostsApproval')));
const CertificateRequestList = Loadable(lazyWithChunkReload(() => import('../views/erp/certificates/CertificateRequestList')));
const CertificateRequestForm = Loadable(lazyWithChunkReload(() => import('../views/erp/certificates/CertificateRequestForm')));
const CertificateRequestDetail = Loadable(lazyWithChunkReload(() => import('../views/erp/certificates/CertificateRequestDetail')));
const CertificateList = Loadable(lazyWithChunkReload(() => import('../views/erp/certificates/CertificateList')));
const CertificateDetail = Loadable(lazyWithChunkReload(() => import('../views/erp/certificates/CertificateDetail')));
const CarbonFactorsSettings = Loadable(lazyWithChunkReload(() => import('../views/erp/certificates/CarbonFactorsSettings')));
const TrialBalanceView = Loadable(lazyWithChunkReload(() => import('../views/erp/reports/TrialBalanceView')));
const IncomeStatementView = Loadable(lazyWithChunkReload(() => import('../views/erp/reports/IncomeStatementView')));
const BalanceSheetView = Loadable(lazyWithChunkReload(() => import('../views/erp/reports/BalanceSheetView')));
const CashFlowView = Loadable(lazyWithChunkReload(() => import('../views/erp/reports/CashFlowView')));
const ChangesInEquityView = Loadable(lazyWithChunkReload(() => import('../views/erp/reports/ChangesInEquityView')));
const VatReportView = Loadable(lazyWithChunkReload(() => import('../views/erp/reports/VatReportView')));

const CommissionSettings = Loadable(lazyWithChunkReload(() => import('../views/erp/commissions/CommissionSettings')));
const MyCommissions = Loadable(lazyWithChunkReload(() => import('../views/erp/commissions/MyCommissions')));

/* ****HR Pages***** */
const DepartmentList = Loadable(lazyWithChunkReload(() => import('../views/erp/hr/departments/DepartmentList')));
const DepartmentForm = Loadable(lazyWithChunkReload(() => import('../views/erp/hr/departments/DepartmentForm')));
const EmployeeList = Loadable(lazyWithChunkReload(() => import('../views/erp/hr/employees/EmployeeList')));
const EmployeeForm = Loadable(lazyWithChunkReload(() => import('../views/erp/hr/employees/EmployeeForm')));
const EmployeeView = Loadable(lazyWithChunkReload(() => import('../views/erp/hr/employees/EmployeeView')));
// Posted tax invoices are locked (corrections go through credit notes); old edit links open the invoice.
const TaxInvoiceEditRedirect = () => {
  const { id } = useParams();
  return <Navigate to={`/erp/tax-invoices/view/${id}`} replace />;
};
const ChangeRequestsPage = Loadable(lazyWithChunkReload(() => import('../views/erp/hr/employees/ChangeRequestsPage')));
const MyProfile = Loadable(lazyWithChunkReload(() => import('../views/erp/hr/employees/MyProfile')));
const MyAttendance = Loadable(lazyWithChunkReload(() => import('../views/erp/hr/attendance/MyAttendance')));
const AttendanceSheet = Loadable(lazyWithChunkReload(() => import('../views/erp/hr/attendance/AttendanceSheet')));
const RegularizationRequestList = Loadable(lazyWithChunkReload(() => import('../views/erp/hr/attendance/RegularizationRequestList')));
const MyLeave = Loadable(lazyWithChunkReload(() => import('../views/erp/hr/leave/MyLeave')));
const LeaveApprovalQueue = Loadable(lazyWithChunkReload(() => import('../views/erp/hr/leave/LeaveApprovalQueue')));
const LeaveTypeList = Loadable(lazyWithChunkReload(() => import('../views/erp/hr/leave/LeaveTypeList')));
const HolidayCalendar = Loadable(lazyWithChunkReload(() => import('../views/erp/hr/leave/HolidayCalendar')));
const PayrollRunList = Loadable(lazyWithChunkReload(() => import('../views/erp/hr/payroll/PayrollRunList')));
const PayrollRunDetail = Loadable(lazyWithChunkReload(() => import('../views/erp/hr/payroll/PayrollRunDetail')));
const PayslipView = Loadable(lazyWithChunkReload(() => import('../views/erp/hr/payroll/PayslipView')));
const MyPayslips = Loadable(lazyWithChunkReload(() => import('../views/erp/hr/payroll/MyPayslips')));

// Public pages (no auth required)
const ClientLocationPicker = Loadable(lazyWithChunkReload(() => import('../views/public/ClientLocationPicker')));
const InspectionLocationPicker = Loadable(lazyWithChunkReload(() => import('../views/public/InspectionLocationPicker')));

// authentication
const Login = Loadable(lazyWithChunkReload(() => import('../views/authentication/auth1/Login')));
const Login2 = Loadable(lazyWithChunkReload(() => import('../views/authentication/auth2/Login2')));
const Register = Loadable(lazyWithChunkReload(() => import('../views/authentication/auth1/Register')));
const Register2 = Loadable(lazyWithChunkReload(() => import('../views/authentication/auth2/Register2')));
const ForgotPassword = Loadable(lazyWithChunkReload(() => import('../views/authentication/auth1/ForgotPassword')));
const ForgotPassword2 = Loadable(lazyWithChunkReload(() => import('../views/authentication/auth2/ForgotPassword2')));
const TwoSteps = Loadable(lazyWithChunkReload(() => import('../views/authentication/auth1/TwoSteps')));
const TwoSteps2 = Loadable(lazyWithChunkReload(() => import('../views/authentication/auth2/TwoSteps2')));
const Error = Loadable(lazyWithChunkReload(() => import('../views/authentication/Error')));
const Maintenance = Loadable(lazyWithChunkReload(() => import('../views/authentication/Maintenance')));

const Router = createBrowserRouter([
  {
    path: '/',
    element: <ProtectedRoute><FullLayout /></ProtectedRoute>,
    errorElement: <ChunkLoadErrorElement />,
    children: [
      { path: '/', element: <Navigate to="/erp/dashboard" /> },
      { path: '/erp', element: <Navigate to="/erp/dashboard" /> },
      { path: '/erp/dashboard', element: <Dashboard /> },
      { path: '/erp/contacts', element: <ContactList /> },
      { path: '/erp/contacts/create', element: <ContactForm /> },
      { path: '/erp/contacts/edit/:id', element: <ContactForm /> },
      { path: '/erp/companies', element: <CompanyList /> },
      { path: '/erp/companies/create', element: <CompanyForm /> },
      { path: '/erp/companies/edit/:id', element: <CompanyForm /> },
      { path: '/erp/companies/view/:id', element: <CompanyView /> },
      { path: '/erp/suppliers', element: <SupplierList /> },
      { path: '/erp/suppliers/create', element: <SupplierForm /> },
      { path: '/erp/suppliers/view/:id', element: <SupplierView /> },
      { path: '/erp/suppliers/edit/:id', element: <SupplierForm /> },
      { path: '/erp/leads', element: <LeadList /> },
      { path: '/erp/leads/create', element: <LeadForm /> },
      { path: '/erp/leads/edit/:id', element: <LeadForm /> },
      { path: '/erp/products', element: <ProductList /> },
      { path: '/erp/products/create', element: <ProductForm /> },
      { path: '/erp/products/edit/:id', element: <ProductForm /> },
      { path: '/erp/deals', element: <RequireNotDriver><DealList /></RequireNotDriver> },
      { path: '/erp/deals/create', element: <RequireNotDriver><DealForm /></RequireNotDriver> },
      { path: '/erp/deals/edit/:id', element: <RequireNotDriver><DealForm /></RequireNotDriver> },
      { path: '/erp/deals/view/:id', element: <RequireDealViewAccess><DealView /></RequireDealViewAccess> },
      { path: '/erp/terms', element: <TermsList /> },
      { path: '/erp/terms/create', element: <TermsForm /> },
      { path: '/erp/terms/edit/:id', element: <TermsForm /> },
      { path: '/erp/quotations', element: <QuotationList /> },
      { path: '/erp/service-orders', element: <QuotationList /> },
      { path: '/erp/quotations/create', element: <RequireQuotationPoEditor><QuotationForm /></RequireQuotationPoEditor> },
      { path: '/erp/quotations/view/:id', element: <QuotationView /> },
      { path: '/erp/quotations/edit/:id', element: <RequireQuotationPoEditor><QuotationForm /></RequireQuotationPoEditor> },
      { path: '/erp/proforma-invoices', element: <ProformaInvoiceList /> },
      { path: '/erp/proforma-invoices/create/:quotationId', element: <RequireInvoiceGenerator><ProformaInvoiceCreate /></RequireInvoiceGenerator> },
      { path: '/erp/proforma-invoices/view/:id', element: <ProformaInvoiceView /> },
      { path: '/erp/tax-invoices', element: <TaxInvoiceList /> },
      { path: '/erp/tax-invoices/create/:proformaId', element: <RequireInvoiceGenerator><TaxInvoiceCreate /></RequireInvoiceGenerator> },
      { path: '/erp/tax-invoices/view/:id', element: <TaxInvoiceView /> },
      { path: '/erp/tax-invoices/edit/:id', element: <TaxInvoiceEditRedirect /> },
      { path: '/erp/accounts/expenses', element: <ExpensesList /> },
      { path: '/erp/accounts/expenses/create', element: <ExpenseCreate /> },
      { path: '/erp/accounts/work-orders', element: <AccountsWorkOrderList /> },
      { path: '/erp/accounts/work-orders/view/:id', element: <AccountsWorkOrderView /> },
      { path: '/erp/receivables', element: <ReceivablesList /> },
      { path: '/erp/receivables/receive-payment', element: <ReceivePaymentView /> },
      { path: '/erp/receivables/aging', element: <AgingSummaryView /> },
      { path: '/erp/receivables/unapplied', element: <UnappliedCreditsView /> },
      { path: '/erp/receivables/statement/:companyId', element: <StatementOfAccountView /> },
      { path: '/erp/payables', element: <PayablesList /> },
      { path: '/erp/vendor-bills', element: <VendorBills /> },
      { path: '/erp/credit-notes', element: <CreditNoteList /> },
      { path: '/erp/payables/suppliers', element: <SupplierPayables /> },
      { path: '/erp/cash-bank-transfers', element: <CashBankTransfers /> },
      { path: '/erp/bank-reconciliation', element: <BankReconciliation /> },
      { path: '/erp/bank-reconciliation/:id', element: <ReconciliationReport /> },
      { path: '/erp/debit-notes', element: <DebitNoteList /> },
      { path: '/erp/debit-notes/:id', element: <DebitNoteView /> },
      { path: '/erp/supplier-advances', element: <SupplierAdvances /> },
      { path: '/erp/suppliers/:id/statement', element: <SupplierStatement /> },
      { path: '/erp/payables/aging', element: <PayablesAgingSummaryView /> },
      { path: '/erp/payment-receipts', element: <PurchasePaymentReceiptsList /> },
      { path: '/erp/payment-receipts/:id', element: <PurchasePaymentReceiptView /> },
      { path: '/erp/purchase-orders', element: <Navigate to="/erp/client-purchase-quotations" replace /> },
      { path: '/erp/client-purchase-quotations', element: <ClientPurchaseQuotationList /> },
      { path: '/erp/vendor-purchase-quotations', element: <VendorPurchaseQuotationList /> },
      { path: '/erp/purchase-orders/create', element: <RequireQuotationPoEditor><PurchaseOrderForm /></RequireQuotationPoEditor> },
      { path: '/erp/purchase-orders/view/:id', element: <PurchaseOrderView /> },
      { path: '/erp/purchase-orders/edit/:id', element: <RequireQuotationPoEditor><PurchaseOrderForm /></RequireQuotationPoEditor> },
      { path: '/erp/client-purchase-orders', element: <ClientPurchaseOrderList /> },
      { path: '/erp/accounts/purchase-orders', element: <AccountsPurchaseOrderList /> },
      { path: '/erp/supplier-purchase-orders', element: <SupplierPurchaseOrderList /> },
      { path: '/erp/roles', element: <RequirePermission permission="roles.read"><RoleList /></RequirePermission> },
      { path: '/erp/roles/create', element: <RequirePermission permission="roles.read"><RoleForm /></RequirePermission> },
      { path: '/erp/roles/edit/:id', element: <RequirePermission permission="roles.read"><RoleForm /></RequirePermission> },
      { path: '/erp/users', element: <RequirePermission permission="users.read"><UserList /></RequirePermission> },
      { path: '/erp/users/create', element: <RequirePermission permission="users.read"><UserForm /></RequirePermission> },
      { path: '/erp/users/edit/:id', element: <RequirePermission permission="users.read"><UserForm /></RequirePermission> },
      { path: '/erp/inspection-requests', element: <InspectionRequestList /> },
      { path: '/erp/inspection-requests/:id', element: <InspectionRequestView /> },
      { path: '/erp/work-orders', element: <WorkOrderList /> },
      { path: '/erp/work-orders/create', element: <RequireWorkOrderCreator><WorkOrderForm /></RequireWorkOrderCreator> },
      { path: '/erp/work-orders/edit/:id', element: <WorkOrderForm /> },
      { path: '/erp/work-orders/view/:id', element: <WorkOrderView /> },
      { path: '/erp/driver/pickups/:taskId', element: <DriverPickupTaskView /> },
      { path: '/erp/grn', element: <GrnList /> },
      { path: '/erp/grn/create', element: <GrnForm /> },
      { path: '/erp/grn/edit/:id', element: <GrnForm /> },
      { path: '/erp/grn/view/:id', element: <GrnView /> },
      { path: '/erp/outbound', element: <OutboundList /> },
      { path: '/erp/outbound/create', element: <OutboundCreate /> },
      { path: '/erp/outbound/view/:id', element: <OutboundView /> },
      { path: '/erp/registers/:kind', element: <RegisterList /> },
      { path: '/erp/pickup-report', element: <PickupReport /> },
      { path: '/erp/inventory', element: <InventoryList /> },
      { path: '/erp/warehouse', element: <WarehouseTracking /> },
      { path: '/erp/warehouse/dashboard', element: <RequirePermission permission="warehouse.dashboard"><InventoryDashboard /></RequirePermission> },
      { path: '/erp/warehouse/batch/:id', element: <WarehouseBatchView /> },
      { path: '/erp/assets', element: <RequirePermission permission="assets.read"><AssetList /></RequirePermission> },
      { path: '/erp/assets/:id', element: <RequirePermission permission="assets.read"><AssetView /></RequirePermission> },
      { path: '/erp/fleet', element: <RequirePermission permission="fleet.read"><FleetDashboard /></RequirePermission> },
      { path: '/erp/fleet/vehicles', element: <RequirePermission permission="fleet.read"><VehicleList /></RequirePermission> },
      { path: '/erp/fleet/vehicles/:id', element: <RequirePermission permission="fleet.read"><VehicleView /></RequirePermission> },
      { path: '/erp/fleet/trips', element: <RequirePermission permission="fleet.read"><TripBoard /></RequirePermission> },
      { path: '/erp/fleet/fuel', element: <RequirePermission permission="fleet.read"><FuelPage /></RequirePermission> },
      { path: '/erp/fleet/maintenance', element: <RequirePermission permission="fleet.read"><MaintenancePage /></RequirePermission> },
      { path: '/erp/fleet/costs', element: <RequirePermission permission="fleet.read"><FleetCosts /></RequirePermission> },
      { path: '/erp/fleet/drivers', element: <RequirePermission permission="fleet.read"><FleetDrivers /></RequirePermission> },
      { path: '/erp/accounts/fleet-costs', element: <RequirePermission permission="accounting.read"><FleetCostsApproval /></RequirePermission> },
      { path: '/erp/certificates/requests', element: <CertificateRequestList /> },
      { path: '/erp/certificates/requests/new', element: <CertificateRequestForm /> },
      { path: '/erp/certificates/requests/view/:id', element: <CertificateRequestDetail /> },
      { path: '/erp/certificates/register', element: <CertificateList /> },
      { path: '/erp/certificates/view/:id', element: <CertificateDetail /> },
      { path: '/erp/settings/carbon-factors', element: <CarbonFactorsSettings /> },
      { path: '/erp/settings/company', element: <RequirePermission permission="settings.manage"><CompanySettings /></RequirePermission> },
      { path: '/erp/settings/dropdowns', element: <RequirePermission permission="settings.manage"><DropdownManager /></RequirePermission> },
      { path: '/erp/account/password', element: <ChangePassword /> },
      { path: '/erp/account/signature', element: <MySignature /> },
      { path: '/erp/settings/fiscal-years', element: <FiscalYearManager /> },
      { path: '/erp/chart-of-accounts', element: <ChartOfAccountsList /> },
      { path: '/erp/journal', element: <JournalList /> },
      { path: '/erp/journal/opening-balances', element: <OpeningBalancesForm /> },
      { path: '/erp/journal/create', element: <JournalEntryCreate /> },
      { path: '/erp/journal/view/:id', element: <JournalEntryView /> },
      { path: '/erp/reports/general-ledger', element: <GeneralLedgerView /> },
      { path: '/erp/reports/trial-balance', element: <TrialBalanceView /> },
      { path: '/erp/reports/income-statement', element: <IncomeStatementView /> },
      { path: '/erp/reports/balance-sheet', element: <BalanceSheetView /> },
      { path: '/erp/reports/cash-flow', element: <CashFlowView /> },
      { path: '/erp/reports/changes-in-equity', element: <ChangesInEquityView /> },
      { path: '/erp/reports/vat-report', element: <VatReportView /> },
      { path: '/erp/commissions/settings', element: <RequirePermission permission="commissions.manage"><CommissionSettings /></RequirePermission> },
      { path: '/erp/commissions/mine', element: <MyCommissions /> },
      { path: '/erp/hr/departments', element: <DepartmentList /> },
      { path: '/erp/hr/departments/create', element: <DepartmentForm /> },
      { path: '/erp/hr/departments/edit/:id', element: <DepartmentForm /> },
      { path: '/erp/hr/employees', element: <EmployeeList /> },
      { path: '/erp/hr/employees/create', element: <EmployeeForm /> },
      { path: '/erp/hr/employees/edit/:id', element: <EmployeeForm /> },
      { path: '/erp/hr/employees/change-requests', element: <ChangeRequestsPage /> },
      { path: '/erp/hr/employees/view/:id', element: <EmployeeView /> },
      { path: '/erp/hr/me', element: <MyProfile /> },
      { path: '/erp/hr/attendance/my', element: <MyAttendance /> },
      { path: '/erp/hr/attendance/sheet', element: <AttendanceSheet /> },
      { path: '/erp/hr/attendance/regularizations', element: <RegularizationRequestList /> },
      { path: '/erp/hr/leave/my', element: <MyLeave /> },
      { path: '/erp/hr/leave/approvals', element: <LeaveApprovalQueue /> },
      { path: '/erp/hr/leave/types', element: <LeaveTypeList /> },
      { path: '/erp/hr/leave/holidays', element: <HolidayCalendar /> },
      { path: '/erp/hr/payroll/runs', element: <PayrollRunList /> },
      { path: '/erp/hr/payroll/runs/:id', element: <PayrollRunDetail /> },
      { path: '/erp/hr/payroll/payslips/:id', element: <PayslipView /> },
      { path: '/erp/hr/payroll/my-payslips', element: <MyPayslips /> },
      { path: '*', element: <Navigate to="/auth/404" /> },
    ],
  },
  {
    path: '/location-pin/:token',
    element: <ClientLocationPicker />,
    errorElement: <ChunkLoadErrorElement />,
  },
  {
    path: '/inspection-location-pin/:token',
    element: <InspectionLocationPicker />,
    errorElement: <ChunkLoadErrorElement />,
  },
  {
    path: '/auth',
    element: <BlankLayout />,
    errorElement: <ChunkLoadErrorElement />,
    children: [
      { path: '404', element: <Error /> },
      { path: '/auth/login', element: <GuestOnly><Login /></GuestOnly> },
      { path: '/auth/login2', element: <Login2 /> },
      { path: '/auth/register', element: <Register /> },
      { path: '/auth/register2', element: <Register2 /> },
      { path: '/auth/forgot-password', element: <ForgotPassword /> },
      { path: '/auth/forgot-password2', element: <ForgotPassword2 /> },
      { path: '/auth/two-steps', element: <TwoSteps /> },
      { path: '/auth/two-steps2', element: <TwoSteps2 /> },
      { path: '/auth/maintenance', element: <Maintenance /> },
      { path: '*', element: <Navigate to="/auth/404" /> },
    ],
  },
]);

export default Router;
