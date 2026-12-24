import { formatApiErrorMessage } from '../utils/formatApiError';
import {
  isDraftBase, draftList, draftCreate, draftUpdate, draftDelete,
} from '../views/erp/hr/employees/shared/draftStore';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1';

class ApiService {
  constructor() {
    this.baseURL = API_BASE_URL;
    this._refreshPromise = null;
  }

  getUploadUrl(path) {
    if (!path) return null;
    const cleanPath = path.startsWith('/') ? path.slice(1) : path;
    return `/uploads/${cleanPath}`;
  }

  getAuthToken() {
    return localStorage.getItem('accessToken');
  }

  getRefreshToken() {
    return localStorage.getItem('refreshToken');
  }

  setAuthToken(token) {
    localStorage.setItem('accessToken', token);
  }

  setRefreshToken(token) {
    localStorage.setItem('refreshToken', token);
  }

  clearTokens() {
    localStorage.removeItem('sessionUser');
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
  }

  /** Endpoints where 401 means bad credentials / invalid refresh — do not force logout redirect. */
  _isAuthCredentialEndpoint(endpoint) {
    return [
      '/auth/login',
      '/auth/register',
      '/auth/refresh-token',
      '/auth/forgot-password',
      '/auth/reset-password',
    ].some((path) => endpoint.startsWith(path));
  }

  async tryRefreshToken() {
    if (this._refreshPromise) return this._refreshPromise;

    this._refreshPromise = (async () => {
      const refreshToken = this.getRefreshToken();
      if (!refreshToken) return false;

      try {
        const response = await fetch(`${this.baseURL}/auth/refresh-token`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        });
        const data = await response.json().catch(() => null);
        if (!response.ok || !data?.data?.accessToken) return false;

        this.setAuthToken(data.data.accessToken);
        if (data.data.refreshToken) {
          this.setRefreshToken(data.data.refreshToken);
        }
        return true;
      } catch {
        return false;
      }
    })();

    try {
      return await this._refreshPromise;
    } finally {
      this._refreshPromise = null;
    }
  }

  _forceLoginRedirect() {
    this.clearTokens();
    if (!window.location.pathname.startsWith('/auth/')) {
      window.location.href = '/auth/login';
    }
  }

  async request(endpoint, options = {}) {
    const url = `${this.baseURL}${endpoint}`;
    const token = this.getAuthToken();

    const isFormData = options.body instanceof FormData;

    const headers = {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...options.headers,
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    try {
      const response = await fetch(url, {
        ...options,
        headers,
      });

      const contentType = response.headers.get('content-type') || '';
      let data;
      if (contentType.includes('application/json')) {
        try {
          data = await response.json();
        } catch (parseErr) {
          const e = new Error('The server sent an unreadable response. Please refresh the page and try again.');
          e.status = response.status;
          throw e;
        }
      } else {
        const text = await response.text().catch(() => '');
        const error = new Error(
          response.status === 413
            ? 'The file or data you sent is too large. Please use a smaller file.'
            : response.status === 502 || response.status === 503
            ? 'The server is restarting or temporarily unavailable. Please wait a minute and try again.'
            : response.status === 504 || response.status === 408
            ? 'The server took too long to respond. Please try again.'
            : response.status === 429
            ? 'Too many requests. Please wait a moment and try again.'
            : response.status === 404
            ? 'The requested page or action was not found. Please refresh the page.'
            : response.status >= 500
            ? 'The server had a problem completing your request. Please try again in a moment.'
            : `The request could not be completed (error ${response.status}). Please try again.`
        );
        error.status = response.status;
        error.response = text.slice(0, 500);
        throw error;
      }

      if (!response.ok) {
        if (response.status === 401 && !options._retry && !this._isAuthCredentialEndpoint(endpoint)) {
          const refreshed = await this.tryRefreshToken();
          if (refreshed) {
            return this.request(endpoint, { ...options, _retry: true });
          }
          this._forceLoginRedirect();
        }
        if (response.status === 403) {
          const message = formatApiErrorMessage(data) || '';
          if (/account is (not active|deactivated)/i.test(message)) {
            this._forceLoginRedirect();
          }
        }
        const error = new Error(formatApiErrorMessage(data));
        error.status = response.status;
        error.errors = data.errors || null;
        error.response = data;
        throw error;
      }

      return data;
    } catch (error) {
      console.error('API Error:', error);
      // fetch() rejects with a bare TypeError when the network is down / server unreachable / blocked
      if (error instanceof TypeError && error.status === undefined) {
        const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
        const friendly = new Error(
          offline
            ? 'You are offline. Please check your internet connection and try again.'
            : 'Cannot reach the server. Please check your internet connection, or try again in a minute.'
        );
        friendly.status = 0;
        friendly.isNetworkError = true;
        throw friendly;
      }
      throw error;
    }
  }

  async get(endpoint, params = {}) {
    const safeParams = params && typeof params === 'object' && !Array.isArray(params) ? params : {};
    const clean = Object.fromEntries(
      Object.entries(safeParams).filter(([, v]) => v !== undefined && v !== null && v !== '')
    );
    const queryString = new URLSearchParams(clean).toString();
    const url = queryString ? `${endpoint}?${queryString}` : endpoint;
    return this.request(url, { method: 'GET' });
  }

  async post(endpoint, data) {
    return this.request(endpoint, {
      method: 'POST',
      body: data instanceof FormData ? data : JSON.stringify(data),
    });
  }

  async put(endpoint, data) {
    return this.request(endpoint, {
      method: 'PUT',
      body: data instanceof FormData ? data : JSON.stringify(data),
    });
  }

  async patch(endpoint, data) {
    return this.request(endpoint, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async delete(endpoint) {
    return this.request(endpoint, {
      method: 'DELETE',
    });
  }

  // Auth endpoints
  async register(data) {
    const response = await this.post('/auth/register', data);
    if (response.data?.accessToken) {
      this.setAuthToken(response.data.accessToken);
      this.setRefreshToken(response.data.refreshToken);
    }
    return response;
  }

  async login(data) {
    const response = await this.post('/auth/login', data);
    if (response.data?.accessToken) {
      this.setAuthToken(response.data.accessToken);
      this.setRefreshToken(response.data.refreshToken);
    }
    return response;
  }

  async logout() {
    try {
      await this.post('/auth/logout');
    } catch (error) {
      // While the server answers "Internal server error" no action works, signing out included.
      if (error.status === 500 && error.message === 'Internal server error') throw error;
      this.clearTokens();
      throw error;
    }
    this.clearTokens();
  }

  async getCurrentUser() {
    return this.get('/auth/me');
  }

  async changePassword(data) {
    return this.put('/auth/change-password', data);
  }

  // Contacts
  async getContacts(params) {
    return this.get('/contacts', params);
  }

  async getContact(id) {
    return this.get(`/contacts/${id}`);
  }

  async createContact(data) {
    return this.post('/contacts', data);
  }

  async updateContact(id, data) {
    return this.put(`/contacts/${id}`, data);
  }

  async deleteContact(id) {
    return this.delete(`/contacts/${id}`);
  }

  // Companies
  async getCompanies(params) {
    return this.get('/companies', params);
  }

  async getCompany(id) {
    return this.get(`/companies/${id}`);
  }

  async createCompany(data) {
    return this.post('/companies', data);
  }

  async updateCompany(id, data) {
    return this.put(`/companies/${id}`, data);
  }

  async deleteCompany(id) {
    return this.delete(`/companies/${id}`);
  }

  // Suppliers
  async getSuppliers(params) {
    return this.get('/suppliers', params);
  }

  async getSupplier(id) {
    return this.get(`/suppliers/${id}`);
  }

  async createSupplier(data) {
    return this.post('/suppliers', data);
  }

  async updateSupplier(id, data) {
    return this.put(`/suppliers/${id}`, data);
  }

  async deleteSupplier(id) {
    return this.delete(`/suppliers/${id}`);
  }

  // Leads
  async getLeads(params) {
    return this.get('/leads', params);
  }

  async getLead(id) {
    return this.get(`/leads/${id}`);
  }

  async createLead(data) {
    return this.post('/leads', data);
  }

  async updateLead(id, data) {
    return this.put(`/leads/${id}`, data);
  }

  async deleteLead(id) {
    return this.delete(`/leads/${id}`);
  }

  async qualifyLead(id, data) {
    return this.post(`/leads/${id}/qualify`, data);
  }

  async requestLeadApproval(id) {
    return this.post(`/leads/${id}/request-approval`, {});
  }

  async approveLeadWithPin(id, pin) {
    return this.post(`/leads/${id}/approve-with-pin`, { pin });
  }

  async disqualifyLead(id, data) {
    return this.post(`/leads/${id}/disqualify`, data);
  }

  async convertLead(id, data) {
    return this.post(`/leads/${id}/convert`, data);
  }

  // Products/Services
  async getProducts(params) {
    return this.get('/products', params);
  }

  /**
   * Fetches every product/service for dropdown use, looping pages until the
   * full catalog is retrieved — no hardcoded pageSize that can truncate the
   * list as the catalog grows. Returns the same {success, data} shape as
   * getProducts() so existing callers work unchanged.
   */
  async getAllProducts(params = {}) {
    const pageSize = 1000; // one request per 1000 items — just a page size, not a cap
    let page = 1;
    let all = [];
    for (;;) {
      const res = await this.getProducts({ ...params, page, pageSize });
      if (!res?.success) return res;
      const items = Array.isArray(res.data) ? res.data : res.data?.items || [];
      all = all.concat(items);
      const totalPages = res.pagination?.totalPages ?? 1;
      if (page >= totalPages || items.length === 0) break;
      page += 1;
    }
    return { success: true, data: all };
  }

  async getProduct(id) {
    return this.get(`/products/${id}`);
  }

  async createProduct(data) {
    return this.post('/products', data);
  }

  async updateProduct(id, data) {
    return this.put(`/products/${id}`, data);
  }

  async deleteProduct(id) {
    return this.delete(`/products/${id}`);
  }

  // Deals
  async getDeals(params) {
    return this.get('/deals', params);
  }

  async getDeal(id) {
    return this.get(`/deals/${id}`);
  }

  async createDeal(data) {
    return this.post('/deals', data);
  }

  async updateDeal(id, data) {
    return this.put(`/deals/${id}`, data);
  }

  async updateDealCollectionDetails(id, data) {
    return this.patch(`/deals/${id}/collection-details`, data);
  }

  async deleteDeal(id) {
    return this.delete(`/deals/${id}`);
  }

  async approveDeal(id) {
    return this.post(`/deals/${id}/approve`, {});
  }

  async requestDealApproval(id) {
    return this.post(`/deals/${id}/request-approval`, {});
  }

  async approveDealWithPin(id, pin) {
    return this.post(`/deals/${id}/approve-with-pin`, { pin });
  }

  async updateDealPayment(id, paidAmount) {
    return this.post(`/deals/${id}/payment`, { paidAmount });
  }

  async saveInspectionReport(dealId, data) {
    return this.put(`/deals/${dealId}/inspection-report`, data);
  }

  // Inspection Requests
  async getQuotationCorrections(id) {
    return this.get(`/quotations/${id}/correction-requests`);
  }

  async requestQuotationCorrection(id, message) {
    return this.post(`/quotations/${id}/correction-requests`, { message });
  }

  async resolveQuotationCorrection(id, requestId, note) {
    return this.post(`/quotations/${id}/correction-requests/${requestId}/resolve`, { note: note || undefined });
  }

  async getInspectionRequests(params) {
    return this.get('/inspection-requests', params);
  }

  async getInspectionRequest(id) {
    return this.get(`/inspection-requests/${id}`);
  }

  async updateInspectionRequestStatus(id, status) {
    return this.request(`/inspection-requests/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  }

  async updateInspectionRequestPriority(id, priority) {
    return this.request(`/inspection-requests/${id}/priority`, {
      method: 'PATCH',
      body: JSON.stringify({ priority }),
    });
  }

  async acceptInspectionRequest(id) {
    return this.post(`/inspection-requests/${id}/accept`, {});
  }

  async rejectInspectionRequest(id, reason) {
    return this.post(`/inspection-requests/${id}/reject`, { reason });
  }

  async getNotifications(params) {
    return this.get('/notifications', params);
  }

  async markNotificationRead(id) {
    return this.request(`/notifications/${id}/read`, { method: 'PATCH' });
  }

  async markAllNotificationsRead() {
    return this.request('/notifications/read-all', { method: 'PATCH' });
  }

  async getInspectors() {
    return this.get('/users/inspectors');
  }

  // Quotations
  async getQuotations(params) {
    return this.get('/quotations', params);
  }

  async getQuotation(id) {
    return this.get(`/quotations/${id}`);
  }

  async createQuotation(data) {
    return this.post('/quotations', data);
  }

  async updateQuotation(id, data) {
    return this.put(`/quotations/${id}`, data);
  }

  async getPickupRequestPrefill(sourceType, id) {
    const base = sourceType === 'purchase_order' ? 'purchase-orders' : 'quotations';
    return this.get(`/${base}/${id}/pickup-request/prefill`);
  }

  async getPickupRequest(sourceType, id) {
    const base = sourceType === 'purchase_order' ? 'purchase-orders' : 'quotations';
    return this.get(`/${base}/${id}/pickup-request`);
  }

  async approveQuotation(id, requestedPickupDate, pickupRequestNote, pickupRequest) {
    return this.post(`/quotations/${id}/approve`, { requestedPickupDate: requestedPickupDate || undefined, pickupRequestNote: pickupRequestNote || undefined, pickupRequest: pickupRequest || undefined });
  }

  async requestQuotationApproval(id, requestedPickupDate, pickupRequestNote, pickupRequest) {
    return this.post(`/quotations/${id}/request-approval`, { requestedPickupDate: requestedPickupDate || undefined, pickupRequestNote: pickupRequestNote || undefined, pickupRequest: pickupRequest || undefined });
  }

  async confirmQuotationPickupDate(id) {
    return this.post(`/quotations/${id}/confirm-pickup-date`, {});
  }

  async requestQuotationPickupReschedule(id, note) {
    return this.post(`/quotations/${id}/request-pickup-reschedule`, { note: note || undefined });
  }

  async rescheduleQuotationPickupDate(id, pickupDate) {
    return this.post(`/quotations/${id}/reschedule-pickup-date`, { pickupDate });
  }

  async deleteQuotation(id) {
    return this.delete(`/quotations/${id}`);
  }

  async getProformaPreviewFromQuotation(quotationId) {
    return this.get(`/proforma-invoices/preview-from-quotation/${quotationId}`);
  }

  async getProformaInvoices(params) {
    return this.get('/proforma-invoices', params);
  }

  async getProformaInvoice(id) {
    return this.get(`/proforma-invoices/${id}`);
  }

  async downloadProformaInvoicePdf(id) {
    return this._downloadPdf(`${this.baseURL}/proforma-invoices/${id}/pdf`, `proforma-invoice-${id}.pdf`);
  }

  async checkProformaDuplicate(params) {
    return this.get('/proforma-invoices/check-duplicate', params);
  }

  async createProformaInvoice(data) {
    return this.post('/proforma-invoices', data);
  }

  async updateProformaInvoice(id, data) {
    return this.put(`/proforma-invoices/${id}`, data);
  }

  async deleteProformaInvoice(id) {
    return this.delete(`/proforma-invoices/${id}`);
  }

  async getTaxPreviewFromProforma(proformaInvoiceId) {
    return this.get(`/tax-invoices/preview-from-proforma/${proformaInvoiceId}`);
  }

  async getTaxInvoices(params) {
    return this.get('/tax-invoices', params);
  }

  async getTaxInvoice(id) {
    return this.get(`/tax-invoices/${id}`);
  }

  async downloadTaxInvoicePdf(id) {
    return this._downloadPdf(`${this.baseURL}/tax-invoices/${id}/pdf`, `tax-invoice-${id}.pdf`);
  }

  async createTaxInvoice(data) {
    return this.post('/tax-invoices', data);
  }

  async updateTaxInvoice(id, data) {
    return this.put(`/tax-invoices/${id}`, data);
  }

  async deleteTaxInvoice(id) {
    return this.delete(`/tax-invoices/${id}`);
  }

  async uploadTaxInvoiceAttachment(file) {
    const url = `${this.baseURL}/upload/tax-invoice-attachment`;
    const token = this.getAuthToken();
    const formData = new FormData();
    formData.append('file', file);
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(url, { method: 'POST', body: formData, headers });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Upload failed');
    return data;
  }

  async getAccountsWorkOrders(params) {
    return this.get('/accounts/work-orders', params);
  }

  async getAccountsExpenses(params) {
    return this.get('/accounts/expenses', params);
  }

  async createAccountsExpense(data) {
    return this.post('/accounts/expenses', data);
  }

  async patchAccountsExpensePayment(id, data) {
    return this.patch(`/accounts/expenses/${id}/payment`, data);
  }

  async getExpensePayments(id) {
    return this.get(`/accounts/expenses/${id}/payments`);
  }

  async getReceivables(params) {
    return this.get('/receivables', params);
  }

  async postReceivablePayment(id, data) {
    return this.post(`/receivables/${id}/payment`, data);
  }

  async receiveCustomerPayment(data) {
    return this.post('/receivables/receive-payment', data);
  }

  async getReceivablePayments(id) {
    return this.get(`/receivables/${id}/payments`);
  }

  async downloadReceivableReceiptPdf(paymentId) {
    return this._downloadPdf(`${this.baseURL}/receivables/payments/${paymentId}/receipt/pdf`, `receipt-${paymentId}.pdf`);
  }

  async downloadStatementOfAccountPdf(companyId, { dateFrom, dateTo } = {}) {
    const qs = new URLSearchParams();
    if (dateFrom) qs.set('dateFrom', dateFrom);
    if (dateTo) qs.set('dateTo', dateTo);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return this._downloadPdf(`${this.baseURL}/receivables/companies/${companyId}/statement/pdf${suffix}`, `statement-of-account-${companyId}.pdf`);
  }

  async getStatementOfAccount(companyId, { dateFrom, dateTo } = {}) {
    return this.get(`/receivables/companies/${companyId}/statement`, { dateFrom, dateTo });
  }

  async getReceivablesAgingSummary(params) {
    return this.get('/receivables/aging-summary', params);
  }

  async getUnappliedCredits() {
    return this.get('/receivables/unapplied');
  }

  async applyUnappliedCredit(paymentTransactionId, allocations) {
    return this.post(`/receivables/unapplied/${paymentTransactionId}/apply`, { allocations });
  }

  async getPayables(params) {
    return this.get('/payables', params);
  }

  async postPayablePayment(id, data) {
    return this.post(`/payables/${id}/payment`, data);
  }

  async getPayablePayments(id) {
    return this.get(`/payables/${id}/payments`);
  }

  async getVendorBillsAwaiting() {
    return this.get('/vendor-bills/awaiting-bill');
  }

  async getVendorBills(params) {
    return this.get('/vendor-bills', params);
  }

  async createVendorBill(data) {
    return this.post('/vendor-bills', data);
  }

  async getPayablesBySupplier(params) {
    return this.get('/payables/by-supplier', params);
  }

  async getSupplierStatement(supplierId, params) {
    return this.get(`/payables/supplier-statement/${supplierId}`, params);
  }

  async getVendorBillsAwaitingWo() {
    return this.get('/vendor-bills/awaiting-wo-expenses');
  }

  async createWoExpenseBill(data) {
    return this.post('/vendor-bills/work-order-expense', data);
  }

  async createDirectVendorBill(data) {
    return this.post('/vendor-bills/direct', data);
  }

  async payVendorBills(data) {
    return this.post('/vendor-bills/pay', data);
  }

  async getCreditNotes(params) {
    return this.get('/credit-notes', params);
  }

  async getCreditNote(id) {
    return this.get(`/credit-notes/${id}`);
  }

  async getInvoiceCreditInfo(taxInvoiceId) {
    return this.get(`/credit-notes/invoice/${taxInvoiceId}/info`);
  }

  async createCreditNote(data) {
    return this.post('/credit-notes', data);
  }

  async downloadCreditNotePdf(id, number) {
    return this._downloadPdf(`${this.baseURL}/credit-notes/${id}/pdf`, `credit-note-${String(number || id).replace(/[\\/]/g, '-')}.pdf`);
  }

  // Supplier debit notes
  async getSupplierDebitNotes(params) {
    return this.get('/supplier-debit-notes', params);
  }

  async getSupplierDebitNote(id) {
    return this.get(`/supplier-debit-notes/${id}`);
  }

  async getBillDebitInfo(vendorBillId) {
    return this.get(`/supplier-debit-notes/bill/${vendorBillId}/info`);
  }

  async createSupplierDebitNote(data) {
    return this.post('/supplier-debit-notes', data);
  }

  // Cash / bank transfers and bank reconciliation
  async getCashBankTransfers(params) {
    return this.get('/cash-bank/transfers', params);
  }

  async createCashBankTransfer(data) {
    return this.post('/cash-bank/transfers', data);
  }

  async getReconciliationWorkspace(params) {
    return this.get('/cash-bank/reconciliation/workspace', params);
  }

  async getReconciliations(params) {
    return this.get('/cash-bank/reconciliation', params);
  }

  async getReconciliationReport(id) {
    return this.get(`/cash-bank/reconciliation/${id}`);
  }

  async saveReconciliation(data) {
    return this.post('/cash-bank/reconciliation', data);
  }

  // Supplier advances
  async getSupplierAdvances(params) {
    return this.get('/supplier-advances', params);
  }

  async getSupplierAdvance(id) {
    return this.get(`/supplier-advances/${id}`);
  }

  async getAdvanceApplyOptions(supplierId) {
    return this.get(`/supplier-advances/supplier/${supplierId}/apply-options`);
  }

  async recordSupplierAdvance(data) {
    return this.post('/supplier-advances', data);
  }

  async applySupplierAdvance(id, data) {
    return this.post(`/supplier-advances/${id}/apply`, data);
  }

  async getPayablesAgingSummary(params) {
    return this.get('/payables/aging-summary', params);
  }

  async getPurchasePaymentReceipts(params) {
    return this.get('/payables/payment-receipts', params);
  }

  async getPurchasePaymentReceipt(paymentId) {
    return this.get(`/payables/payment-receipts/${paymentId}`);
  }

  async getAccountsWorkOrder(id) {
    return this.get(`/accounts/work-orders/${id}`);
  }

  async approveAccountsTaskExpense(workOrderId, taskExpenseId, data) {
    return this.post(`/accounts/work-orders/${workOrderId}/task-expenses/${taskExpenseId}/approve`, data);
  }

  async rejectAccountsTaskExpense(workOrderId, taskExpenseId, reason) {
    return this.post(`/accounts/work-orders/${workOrderId}/task-expenses/${taskExpenseId}/reject`, { reason });
  }

  _filenameFromContentDisposition(disposition, fallback) {
    if (!disposition || typeof disposition !== 'string') return fallback;
    const m = disposition.match(/filename\*?=(?:UTF-8'')?["']?([^"';]+)/i) || disposition.match(/filename="([^"]+)"/i);
    if (!m?.[1]) return fallback;
    try {
      return decodeURIComponent(m[1].replace(/"/g, '').trim());
    } catch {
      return m[1].replace(/"/g, '').trim() || fallback;
    }
  }

  async _downloadPdf(url, fallbackName) {
    const token = this.getAuthToken();
    const res = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      const msg = text?.match(/"message":"([^"]+)"/)?.[1] || 'Failed to download PDF';
      throw new Error(msg);
    }
    const blob = await res.blob();
    if (blob.type !== 'application/pdf' || blob.size < 100) {
      const text = await blob.text();
      const err = text?.match(/"message":"([^"]+)"/)?.[1] || 'Invalid PDF response';
      throw new Error(err);
    }
    const fname = this._filenameFromContentDisposition(res.headers.get('Content-Disposition'), fallbackName);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fname;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async downloadQuotationPdf(id, { documentType } = {}) {
    const qs = documentType ? `?documentType=${encodeURIComponent(documentType)}` : '';
    const url = `${this.baseURL}/quotations/${id}/pdf${qs}`;
    const token = this.getAuthToken();
    const res = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      const msg = text?.match(/"message":"([^"]+)"/)?.[1] || 'Failed to download PDF';
      throw new Error(msg);
    }
    const blob = await res.blob();
    if (blob.type !== 'application/pdf' || blob.size < 100) {
      const text = await blob.text();
      const err = text?.match(/"message":"([^"]+)"/)?.[1] || 'Invalid PDF response';
      throw new Error(err);
    }
    const fname = this._filenameFromContentDisposition(res.headers.get('Content-Disposition'), `quotation-${id}.pdf`);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fname;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  // Purchase Orders
  async getPurchaseOrders(params) {
    return this.get('/purchase-orders', params);
  }

  async getPurchaseOrder(id) {
    return this.get(`/purchase-orders/${id}`);
  }

  async createPurchaseOrder(data) {
    return this.post('/purchase-orders', data);
  }

  async updatePurchaseOrder(id, data) {
    return this.put(`/purchase-orders/${id}`, data);
  }

  async approvePurchaseOrder(id, requestedPickupDate, pickupRequestNote, pickupRequest) {
    return this.post(`/purchase-orders/${id}/approve`, { requestedPickupDate: requestedPickupDate || undefined, pickupRequestNote: pickupRequestNote || undefined, pickupRequest: pickupRequest || undefined });
  }

  async requestPurchaseOrderApproval(id, requestedPickupDate, pickupRequestNote, pickupRequest) {
    return this.post(`/purchase-orders/${id}/request-approval`, { requestedPickupDate: requestedPickupDate || undefined, pickupRequestNote: pickupRequestNote || undefined, pickupRequest: pickupRequest || undefined });
  }

  async confirmPurchaseOrderPickupDate(id) {
    return this.post(`/purchase-orders/${id}/confirm-pickup-date`, {});
  }

  async requestPurchaseOrderPickupReschedule(id, note) {
    return this.post(`/purchase-orders/${id}/request-pickup-reschedule`, { note: note || undefined });
  }

  async reschedulePurchaseOrderPickupDate(id, pickupDate) {
    return this.post(`/purchase-orders/${id}/reschedule-pickup-date`, { pickupDate });
  }

  async deletePurchaseOrder(id) {
    return this.delete(`/purchase-orders/${id}`);
  }

  async downloadPurchaseOrderPdf(id, { documentType } = {}) {
    const qs = documentType ? `?documentType=${encodeURIComponent(documentType)}` : '';
    const url = `${this.baseURL}/purchase-orders/${id}/pdf${qs}`;
    const token = this.getAuthToken();
    const res = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      const msg = text?.match(/"message":"([^"]+)"/)?.[1] || 'Failed to download PDF';
      throw new Error(msg);
    }
    const blob = await res.blob();
    if (blob.type !== 'application/pdf' || blob.size < 100) {
      const text = await blob.text();
      const err = text?.match(/"message":"([^"]+)"/)?.[1] || 'Invalid PDF response';
      throw new Error(err);
    }
    const fname = this._filenameFromContentDisposition(res.headers.get('Content-Disposition'), `purchase-order-${id}.pdf`);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fname;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  // Terms and Conditions
  async getTermsAndConditions(params) {
    return this.get('/terms', params);
  }

  async getTermsAndConditionsById(id) {
    return this.get(`/terms/${id}`);
  }

  async createTermsAndConditions(data) {
    return this.post('/terms', data);
  }

  async updateTermsAndConditions(id, data) {
    return this.put(`/terms/${id}`, data);
  }

  async deleteTermsAndConditions(id) {
    return this.delete(`/terms/${id}`);
  }

  // Material Types
  async getMaterialTypes() {
    return this.get('/material-types');
  }

  async uploadDealImage(file) {
    const url = `${this.baseURL}/upload/deal-image`;
    const token = this.getAuthToken();
    const formData = new FormData();
    formData.append('file', file);
    const headers = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await fetch(url, { method: 'POST', body: formData, headers });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Upload failed');
    return data;
  }

  async uploadWdsAttachment(file) {
    const url = `${this.baseURL}/upload/wds-attachment`;
    const token = this.getAuthToken();
    const formData = new FormData();
    formData.append('file', file);
    const headers = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await fetch(url, { method: 'POST', body: formData, headers });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Upload failed');
    return data;
  }

  async uploadCompanyDocument(file) {
    const url = `${this.baseURL}/upload/company-document`;
    const token = this.getAuthToken();
    const formData = new FormData();
    formData.append('file', file);
    const headers = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await fetch(url, { method: 'POST', body: formData, headers });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Upload failed');
    return data;
  }

  async uploadInspectionDocument(file) {
    const url = `${this.baseURL}/upload/inspection-document`;
    const token = this.getAuthToken();
    const formData = new FormData();
    formData.append('file', file);
    const headers = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await fetch(url, { method: 'POST', body: formData, headers });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Upload failed');
    return data;
  }

  async uploadExpenseEvidence(file) {
    const url = `${this.baseURL}/upload/expense-evidence`;
    const token = this.getAuthToken();
    const formData = new FormData();
    formData.append('file', file);
    const headers = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await fetch(url, { method: 'POST', body: formData, headers });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Upload failed');
    return data;
  }

  // Tenants (Company Settings)
  async getTenant() {
    return this.get('/tenants/me');
  }

  async getPublicLogo() {
    const url = `${this.baseURL}/tenants/logo`;
    const res = await fetch(url);
    return res.json();
  }

  async updateTenant(data) {
    return this.put('/tenants/me', data);
  }

  async updateLeadApprovalPin(pin) {
    return this.put('/tenants/me/lead-approval-pin', { pin });
  }

  async uploadTenantLogo(file) {
    const formData = new FormData();
    formData.append('file', file);
    return this.post('/upload/tenant-logo', formData);
  }

  async uploadUserAvatar(file) {
    const formData = new FormData();
    formData.append('file', file);
    return this.post('/upload/user-avatar', formData);
  }

  async uploadMySignature(file) {
    const formData = new FormData();
    formData.append('file', file);
    return this.post('/upload/my-signature', formData);
  }

  async deleteMySignature() {
    return this.delete('/upload/my-signature');
  }

  async uploadTenantSignature(file) {
    const formData = new FormData();
    formData.append('file', file);
    return this.post('/upload/tenant-signature', formData);
  }

  async deleteTenantSignature() {
    return this.delete('/upload/tenant-signature');
  }

  // Dropdowns
  async getAllDropdowns() {
    return this.get('/dropdowns/all');
  }

  /** Every country (existing dropdown values first). */
  async getWorldCountries() {
    return this.get('/dropdowns/world/countries');
  }

  /** Cities of one country (stored value, name or ISO code). */
  async getWorldCities(country) {
    return this.get('/dropdowns/world/cities', { country });
  }

  async getDropdownsByCategory(category) {
    return this.get(`/dropdowns/category/${category}`);
  }

  async createDropdown(data) {
    return this.post('/dropdowns', data);
  }

  async updateDropdown(id, data) {
    return this.put(`/dropdowns/${id}`, data);
  }

  async deleteDropdown(id) {
    return this.delete(`/dropdowns/${id}`);
  }

  // Users (for admin)
  async getUsers(params) {
    return this.get('/users', params);
  }

  async getAssignees(params) {
    return this.get('/users/assignees', params);
  }

  async getDrivers() {
    return this.get('/users/drivers');
  }

  async getUser(id) {
    return this.get(`/users/${id}`);
  }

  async createUser(data) {
    return this.post('/users', data);
  }

  async updateUser(id, data) {
    return this.put(`/users/${id}`, data);
  }

  async changeUserPassword(id, password) {
    return this.put(`/users/${id}/password`, { password });
  }

  async deleteUser(id) {
    return this.delete(`/users/${id}`);
  }

  async disableUser(id) {
    return this.patch(`/users/${id}/disable`);
  }

  async enableUser(id) {
    return this.patch(`/users/${id}/enable`);
  }

  async impersonateUser(id) {
    return this.post(`/users/${id}/impersonate`);
  }

  // Roles
  async getRoles(params) {
    return this.get('/roles', params);
  }

  async getRole(id) {
    return this.get(`/roles/${id}`);
  }

  async createRole(data) {
    return this.post('/roles', data);
  }

  async updateRole(id, data) {
    return this.put(`/roles/${id}`, data);
  }

  // Dynamic access control (roles matrix, data scopes, field rules, per-user overrides)
  async getAccessCatalog() {
    return this.get('/roles/catalog');
  }

  async saveRoleAccess(id, data) {
    return this.put(`/roles/${id}/access`, data);
  }

  async cloneRole(id, data) {
    return this.post(`/roles/${id}/clone`, data);
  }

  async resetRole(id) {
    return this.post(`/roles/${id}/reset`, {});
  }

  async getRoleUsers(id) {
    return this.get(`/roles/${id}/users`);
  }

  async getPermissionHolders(name) {
    return this.get(`/roles/permissions/${encodeURIComponent(name)}/holders`);
  }

  async getAccessAudit(params) {
    return this.get('/roles/audit', params);
  }

  async getUserAccess(userId) {
    return this.get(`/roles/user-access/${userId}`);
  }

  async saveUserAccessOverrides(userId, overrides) {
    return this.put(`/roles/user-access/${userId}/overrides`, { overrides });
  }

  // Work Orders
  async getWorkOrders(params) {
    return this.get('/work-orders', params);
  }

  async getWorkOrder(id) {
    return this.get(`/work-orders/${id}`);
  }

  async createWorkOrder(data) {
    return this.post('/work-orders', data);
  }

  async updateWorkOrder(id, data) {
    return this.put(`/work-orders/${id}`, data);
  }

  async deleteWorkOrder(id) {
    return this.delete(`/work-orders/${id}`);
  }

  async updateWorkOrderTaskStatus(workOrderId, taskId, status) {
    return this.request(`/work-orders/${workOrderId}/tasks/${taskId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  }

  async updateWorkOrderTaskNotes(workOrderId, taskId, notes) {
    return this.request(`/work-orders/${workOrderId}/tasks/${taskId}/notes`, {
      method: 'PATCH',
      body: JSON.stringify({ notes }),
    });
  }

  async updateWorkOrderTaskAssignment(workOrderId, taskId, assignedTo, extra = {}) {
    return this.request(`/work-orders/${workOrderId}/tasks/${taskId}/assign`, {
      method: 'PATCH',
      body: JSON.stringify({ assignedTo, ...extra }),
    });
  }

  async updateWorkOrderTaskAssignees(workOrderId, taskId, assigneeIds) {
    return this.request(`/work-orders/${workOrderId}/tasks/${taskId}/assign`, {
      method: 'PATCH',
      body: JSON.stringify({ assigneeIds }),
    });
  }

  // Work order task evidence files
  async listWorkOrderTaskFiles(workOrderId, taskId) {
    return this.get(`/work-orders/${workOrderId}/tasks/${taskId}/files`);
  }

  async uploadWorkOrderTaskFiles(workOrderId, taskId, filesArray) {
    const formData = new FormData();
    Array.from(filesArray || []).forEach((f) => formData.append('files', f));
    return this.post(`/work-orders/${workOrderId}/tasks/${taskId}/files`, formData);
  }

  async deleteWorkOrderTaskFile(workOrderId, taskId, fileId) {
    return this.delete(`/work-orders/${workOrderId}/tasks/${taskId}/files/${fileId}`);
  }

  async linkWorkOrderTaskFileToCertificate(workOrderId, taskId, fileId, certificateRequestId) {
    return this.post(`/work-orders/${workOrderId}/tasks/${taskId}/files/${fileId}/link-certificate`, { certificateRequestId });
  }

  async getWorkTypes(params) {
    return this.get('/work-types', params);
  }

  async getWorkType(id) {
    return this.get(`/work-types/${id}`);
  }

  async createWorkType(data) {
    return this.post('/work-types', data);
  }

  async updateWorkType(id, data) {
    return this.put(`/work-types/${id}`, data);
  }

  async deleteWorkType(id) {
    return this.delete(`/work-types/${id}`);
  }

  async getExpenseCategories(params) {
    return this.get('/expense-categories', params);
  }

  async createExpenseCategory(data) {
    return this.post('/expense-categories', data);
  }

  async getGrns(params) {
    return this.get('/grn', params);
  }

  async getInventoryItems(params) {
    return this.get('/grn/inventory', params);
  }

  async getGrn(id) {
    return this.get(`/grn/${id}`);
  }

  async createGrn(data) {
    return this.post('/grn', data);
  }

  async updateGrn(id, data) {
    return this.patch(`/grn/${id}`, data);
  }

  async approveGrn(id) {
    return this.post(`/grn/${id}/approve`);
  }

  async getStorageFacilities() {
    return this.get('/grn/facilities');
  }

  async updateStorageFacility(id, name) {
    return this.patch(`/grn/facilities/${id}`, { name });
  }

  async deleteStorageFacility(id) {
    return this.delete(`/grn/facilities/${id}`);
  }

  async createStorageFacility(name) {
    return this.post('/grn/facilities', { name });
  }

  // Outbound entries are built from warehouse batches
  async getOutboundBatches(params) {
    return this.get('/outbound/available-batches', params);
  }

  async createOutbound(data) {
    return this.post('/outbound', data);
  }

  async getOutbounds(params) {
    return this.get('/outbound', params);
  }

  async getOutbound(id) {
    return this.get(`/outbound/${id}`);
  }

  async updateOutbound(id, data) {
    return this.patch(`/outbound/${id}`, data);
  }

  async requestOutboundDelivery(id, data) {
    return this.post(`/outbound/${id}/delivery-request`, data);
  }

  async setOutboundDeliveryDate(id, data) {
    return this.post(`/outbound/${id}/delivery-date`, data);
  }

  async confirmOutboundDelivery(id) {
    return this.post(`/outbound/${id}/confirm-delivery`);
  }

  async requestOutboundReschedule(id, note) {
    return this.post(`/outbound/${id}/request-reschedule`, { note });
  }

  async updateGatepassTags(id, items) {
    return this.put(`/outbound/${id}/gatepass-tags`, { items });
  }

  async downloadGatepassPdf(id, number) {
    return this._downloadPdf(`${this.baseURL}/outbound/${id}/gatepass`, `gatepass-${String(number || id).replace(/[\\/]/g, '-')}.pdf`);
  }

  // Registers: purchase | service | sales
  async getRegister(kind, params) {
    return this.get(`/registers/${kind}`, params);
  }

  // Pickup report
  async getPickupReport(params) {
    return this.get('/pickup-reports', params);
  }

  async downloadPickupReportCsv(params) {
    const token = this.getAuthToken();
    const qs = new URLSearchParams(Object.entries(params || {}).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString();
    const res = await fetch(`${this.baseURL}/pickup-reports/export${qs ? `?${qs}` : ''}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
    if (!res.ok) throw new Error('Could not export the pickup report');
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `pickup-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  async downloadPickupNotePdf(taskId) {
    return this._downloadPdf(`${this.baseURL}/pickup-reports/${taskId}/pdf`, `pickup-note-${taskId}.pdf`);
  }

  async downloadInspectionReportPdf(dealId) {
    return this._downloadPdf(`${this.baseURL}/deals/${dealId}/inspection-report/pdf`, `inspection-report-${dealId}.pdf`);
  }

  async downloadGrnPdf(id) {
    const url = `${this.baseURL}/grn/${id}/pdf`;
    const token = this.getAuthToken();
    const res = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      const msg = text?.match(/"message":"([^"]+)"/)?.[1] || 'Failed to download GRN report';
      throw new Error(msg);
    }
    const blob = await res.blob();
    if (blob.type !== 'application/pdf' || blob.size < 100) {
      const text = await blob.text();
      const err = text?.match(/"message":"([^"]+)"/)?.[1] || 'Invalid PDF response';
      throw new Error(err);
    }
    const fname = this._filenameFromContentDisposition(res.headers.get('Content-Disposition'), `grn-${id}.pdf`);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fname;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  // Certificate Management
  async getCertificateRequests(params) {
    return this.get('/certificate-requests', params);
  }

  async getCertificateRequest(id) {
    return this.get(`/certificate-requests/${id}`);
  }

  async getCertificateRequestAutofill(dealId) {
    return this.get(`/certificate-requests/autofill/${dealId}`);
  }

  async getCertificateRequestTaskEvidence(id) {
    return this.get(`/certificate-requests/${id}/task-evidence`);
  }

  async createCertificateRequest(data) {
    return this.post('/certificate-requests', data);
  }

  async updateCertificateRequest(id, data) {
    return this.put(`/certificate-requests/${id}`, data);
  }

  async verifyCertificateRequest(id, data) {
    return this.post(`/certificate-requests/${id}/verify`, data);
  }

  async generateCertificates(id, types) {
    return this.post(`/certificate-requests/${id}/generate`, { types });
  }

  async uploadCertificateAttachment(file) {
    const url = `${this.baseURL}/upload/certificate-attachment`;
    const token = this.getAuthToken();
    const formData = new FormData();
    formData.append('file', file);
    const headers = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await fetch(url, { method: 'POST', body: formData, headers });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Upload failed');
    return data;
  }

  async getCertificates(params) {
    return this.get('/certificates', params);
  }

  async getCertificate(id) {
    return this.get(`/certificates/${id}`);
  }

  async downloadCertificatePdf(id, certificateNumber) {
    const url = `${this.baseURL}/certificates/${id}/pdf`;
    const token = this.getAuthToken();
    const res = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      const msg = text?.match(/"message":"([^"]+)"/)?.[1] || 'Failed to download certificate';
      throw new Error(msg);
    }
    const blob = await res.blob();
    if (blob.type !== 'application/pdf' || blob.size < 100) {
      const text = await blob.text();
      const err = text?.match(/"message":"([^"]+)"/)?.[1] || 'Invalid PDF response';
      throw new Error(err);
    }
    const fname = this._filenameFromContentDisposition(res.headers.get('Content-Disposition'), `certificate-${certificateNumber || id}.pdf`);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fname;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async getCarbonFootprintFactors() {
    return this.get('/carbon-footprint-factors');
  }

  async saveCarbonFootprintFactor(data) {
    return this.post('/carbon-footprint-factors', data);
  }

  async getDashboardOverview(params = {}) {
    return this.get('/dashboard/overview', params);
  }

  async getDriverPickups() {
    return this.get('/driver/pickups');
  }

  async getDriverPickup(taskId) {
    return this.get(`/driver/pickups/${taskId}`);
  }

  async startDriverPickup(taskId) {
    return this.post(`/driver/pickups/${taskId}/start`);
  }

  async completeDriverPickup(taskId) {
    return this.post(`/driver/pickups/${taskId}/complete`);
  }

  async getWorkOrderTaskPickupNote(workOrderId, taskId) {
    return this.get(`/work-orders/${workOrderId}/tasks/${taskId}/pickup-note`);
  }

  async saveWorkOrderTaskPickupNote(workOrderId, taskId, note) {
    return this.put(`/work-orders/${workOrderId}/tasks/${taskId}/pickup-note`, note);
  }

  async getOutboundParties() {
    return this.get('/outbound/parties');
  }

  async saveDriverPickupNote(taskId, note) {
    return this.put(`/driver/pickups/${taskId}/note`, note);
  }

  async completeDriverPickupWithData(taskId, formData) {
    const url = `${this.baseURL}/driver/pickups/${taskId}/complete`;
    const token = this.getAuthToken();
    const headers = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await fetch(url, { method: 'POST', body: formData, headers });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Failed to confirm pickup');
    return data;
  }

  async assignRolePermissions(roleId, permissionIds) {
    return this.post(`/roles/${roleId}/permissions`, { permissions: permissionIds });
  }

  async getAllPermissions() {
    return this.get('/roles/permissions/all');
  }

  async deleteRole(id) {
    return this.delete(`/roles/${id}`);
  }

  // ─── Fiscal Years ────────────────────────────────────────────────────────────
  async getFiscalYears() { return this.get('/fiscal-years'); }
  async createFiscalYear(data) { return this.post('/fiscal-years', data); }
  async closeFiscalYear(id) { return this.post(`/fiscal-years/${id}/close`); }
  async getFiscalYearPeriods(fyId) { return this.get(`/fiscal-years/${fyId}/periods`); }
  async closePeriod(fyId, periodId) { return this.post(`/fiscal-years/${fyId}/periods/${periodId}/close`); }
  async reopenPeriod(fyId, periodId) { return this.post(`/fiscal-years/${fyId}/periods/${periodId}/reopen`); }

  // ─── Chart of Accounts ───────────────────────────────────────────────────────
  async getChartOfAccounts(params) { return this.get('/chart-of-accounts', params); }
  async getChartOfAccount(id) { return this.get(`/chart-of-accounts/${id}`); }
  async createChartOfAccount(data) { return this.post('/chart-of-accounts', data); }
  async updateChartOfAccount(id, data) { return this.put(`/chart-of-accounts/${id}`, data); }
  async deleteChartOfAccount(id) { return this.delete(`/chart-of-accounts/${id}`); }
  async seedChartOfAccounts() { return this.post('/chart-of-accounts/seed'); }
  async getNextAccountCode(params) { return this.get('/chart-of-accounts/next-code', params); }
  async getChartAccountUsage(id) { return this.get(`/chart-of-accounts/${id}/usage`); }

  // ─── Journal ─────────────────────────────────────────────────────────────────
  async getJournalEntries(params) { return this.get('/journal', params); }
  async getJournalEntry(id) { return this.get(`/journal/${id}`); }
  async createJournalEntry(data) { return this.post('/journal', data); }
  async postOpeningBalances(data) { return this.post('/journal/opening-balances', data); }
  async reverseJournalEntry(id, data) { return this.post(`/journal/${id}/reverse`, data); }

  // ─── Financial Reports ────────────────────────────────────────────────────────
  async getTrialBalance(params) { return this.get('/reports/trial-balance', params); }
  async getGeneralLedger(params) { return this.get('/reports/general-ledger', params); }
  async getIncomeStatement(params) { return this.get('/reports/income-statement', params); }
  async getBalanceSheet(params) { return this.get('/reports/balance-sheet', params); }
  async getCashFlowStatement(params) { return this.get('/reports/cash-flow', params); }
  async getChangesInEquity(params) { return this.get('/reports/changes-in-equity', params); }
  async getVatReport(params) { return this.get('/reports/vat-report', params); }

  async downloadVatReportExcel({ dateFrom, dateTo }) {
    const token = this.getAuthToken();
    const res = await fetch(`${this.baseURL}/reports/vat-report/export?dateFrom=${encodeURIComponent(dateFrom)}&dateTo=${encodeURIComponent(dateTo)}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new Error('Could not export the VAT report');
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `vat-return-${dateFrom}-to-${dateTo}.xlsx`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  // ─── Location Share ────────────────────────────────────────────────────────────
  async generateLocationShareToken(dealId) { return this.post(`/location-share/deals/${dealId}/token`); }
  async getLocationShareInfo(token) { return this.get(`/location-share/pin/${token}`); }
  async submitClientLocation(token, pickupLocation) { return this.post(`/location-share/pin/${token}`, { pickupLocation }); }

  // ─── Inspection Location Share ─────────────────────────────────────────────────
  async generateInspectionLocationShareToken(inspectionRequestId) { return this.post(`/inspection-location-share/requests/${inspectionRequestId}/token`); }
  async getInspectionLocationShareInfo(token) { return this.get(`/inspection-location-share/pin/${token}`); }
  async submitInspectionLocation(token, pickupLocation) { return this.post(`/inspection-location-share/pin/${token}`, { pickupLocation }); }

  // ─── Sales Commissions ──────────────────────────────────────────────────────────
  async getCommissionSettings() { return this.get('/commissions/settings'); }
  async setCommissionRate(userId, commissionPercentage, effectiveFrom) {
    return this.put(`/commissions/settings/${userId}`, { commissionPercentage, effectiveFrom });
  }
  async getMyCommissions(params) { return this.get('/commissions/me', params); }
  async getAllCommissions(params) { return this.get('/commissions', params); }
  async payCommission(id) { return this.post(`/commissions/${id}/pay`); }

  // ─── HR: Departments ────────────────────────────────────────────────────────────
  async getHrDepartments(params) { return this.get('/hr/departments', params); }
  async getHrDepartment(id) { return this.get(`/hr/departments/${id}`); }
  async createHrDepartment(data) { return this.post('/hr/departments', data); }
  async updateHrDepartment(id, data) { return this.put(`/hr/departments/${id}`, data); }
  async deleteHrDepartment(id) { return this.delete(`/hr/departments/${id}`); }

  // ─── HR: Employees ──────────────────────────────────────────────────────────────
  async getHrEmployees(params) { return this.get('/hr/employees', params); }
  async getHrEmployee(id) { return this.get(`/hr/employees/${id}`); }
  async getMyEmployeeRecord() { return this.get('/hr/employees/me'); }
  async createHrEmployee(data) { return this.post('/hr/employees', data); }
  async updateHrEmployee(id, data) { return this.put(`/hr/employees/${id}`, data); }
  async offboardHrEmployee(id, exitDate) { return this.post(`/hr/employees/${id}/offboard`, { exitDate }); }
  async getHrSalaryStructureHistory(employeeId) { return this.get(`/hr/employees/${employeeId}/salary-structure`); }
  async setHrSalaryStructure(employeeId, data) { return this.post(`/hr/employees/${employeeId}/salary-structure`, data); }
  async uploadHrEmployeePhoto(employeeId, file) {
    const formData = new FormData();
    formData.append('file', file);
    return this.post(`/hr/employees/${employeeId}/photo`, formData);
  }
  async uploadMyEmployeePhoto(file) {
    const formData = new FormData();
    formData.append('file', file);
    return this.post('/hr/employees/me/photo', formData);
  }

  // ─── HR: Employee expanded self-service / profile ────────────────────────────────
  async getMySalaryHistory() { return this.get('/hr/employees/me/salary-history'); }
  async getMyEmployeeHistory() { return this.get('/hr/employees/me/history'); }
  async getHrEmployeeHistory(employeeId) { return this.get(`/hr/employees/${employeeId}/history`); }

  // ─── HR: Document types & Designations lookups ───────────────────────────────────
  async getEmployeeDocumentTypes() { return this.get('/hr/employees/document-types'); }
  async createEmployeeDocumentType(name) { return this.post('/hr/employees/document-types', { name }); }
  async getEmployeeDesignations() { return this.get('/hr/employees/designations'); }
  async getEmployeeWorkLocations() { return this.get('/hr/employees/work-locations'); }

  // ─── HR: Employee Information PDF ─────────────────────────────────────────────────
  async downloadHrEmployeeInfoPdf(employeeId) {
    return this._downloadPdf(`${this.baseURL}/hr/employees/${employeeId}/info-pdf`, `employee-info-${employeeId}.pdf`);
  }
  async downloadMyEmployeeInfoPdf() {
    return this._downloadPdf(`${this.baseURL}/hr/employees/me/info-pdf`, 'employee-info.pdf');
  }

  async createMyChangeRequest(data) { return this.post('/hr/employees/me/change-requests', data); }
  async listMyChangeRequests() { return this.get('/hr/employees/me/change-requests'); }
  async listHrChangeRequests() { return this.get('/hr/employees/change-requests'); }
  async approveHrChangeRequest(id) { return this.post(`/hr/employees/change-requests/${id}/approve`); }
  async rejectHrChangeRequest(id, rejectionReason) { return this.post(`/hr/employees/change-requests/${id}/reject`, { rejectionReason }); }

  // Generic child-record CRUD shared by self-service (base='/hr/employees/me') and
  // HR-side (base=`/hr/employees/${employeeId}`) routes — entity is one of:
  // emergency-contacts, dependents, qualifications, skills, certifications,
  // previous-employment, documents.
  // A `draft:` base is the in-memory staging area used by the Add Employee page (see draftStore).
  async listEmployeeChildRecords(base, entity) {
    return isDraftBase(base) ? draftList(base, entity) : this.get(`${base}/${entity}`);
  }
  async createEmployeeChildRecord(base, entity, data) {
    return isDraftBase(base) ? draftCreate(base, entity, data) : this.post(`${base}/${entity}`, data);
  }
  async updateEmployeeChildRecord(base, entity, id, data) {
    return isDraftBase(base) ? draftUpdate(base, entity, id, data) : this.put(`${base}/${entity}/${id}`, data);
  }
  async deleteEmployeeChildRecord(base, entity, id) {
    return isDraftBase(base) ? draftDelete(base, entity, id) : this.delete(`${base}/${entity}/${id}`);
  }

  // -- IT Asset tracking (HR-side return action + generated forms) --------------
  async markEmployeeAssetReturned(employeeId, id, returnedDate) {
    return this.post(`/hr/employees/${employeeId}/assets/${id}/return`, { returnedDate });
  }
  async downloadItAssetFormPdf(employeeId) {
    return this._downloadPdf(`${this.baseURL}/hr/employees/${employeeId}/asset-form-pdf`, `it-asset-form-${employeeId}.pdf`);
  }
  async downloadSalaryCertificatePdf(employeeId) {
    return this._downloadPdf(`${this.baseURL}/hr/employees/${employeeId}/salary-certificate-pdf`, `salary-certificate-${employeeId}.pdf`);
  }
  async downloadSalarySlipPdf(employeeId) {
    return this._downloadPdf(`${this.baseURL}/hr/employees/${employeeId}/salary-slip-pdf`, `salary-slip-${employeeId}.pdf`);
  }
  async downloadHandoverFormPdf(employeeId) {
    return this._downloadPdf(`${this.baseURL}/hr/employees/${employeeId}/handover-form-pdf`, `handover-form-${employeeId}.pdf`);
  }

  // HR-only employee notes
  async getEmployeeNotes(employeeId) { return this.get(`/hr/employees/${employeeId}/notes`); }
  async createEmployeeNote(employeeId, noteText) { return this.post(`/hr/employees/${employeeId}/notes`, { noteText }); }
  async updateEmployeeNote(employeeId, id, noteText) { return this.put(`/hr/employees/${employeeId}/notes/${id}`, { noteText }); }
  async deleteEmployeeNote(employeeId, id) { return this.delete(`/hr/employees/${employeeId}/notes/${id}`); }

  // ─── HR: Attendance ─────────────────────────────────────────────────────────────
  async hrCheckIn(coords) { return this.post('/hr/attendance/check-in', coords || {}); }
  async hrCheckOut(coords) { return this.post('/hr/attendance/check-out', coords || {}); }
  async getHrTodayAttendance() { return this.get('/hr/attendance/today'); }
  async getMyAttendanceSheet(params) { return this.get('/hr/attendance/my-sheet', params); }
  async getHrAttendanceSheet(employeeId, params) { return this.get(`/hr/attendance/sheet/${employeeId}`, params); }
  async listHrAttendance(params) { return this.get('/hr/attendance', params); }
  async manualHrAttendance(data) { return this.post('/hr/attendance/manual', data); }
  async getHrAttendanceTodayAll() { return this.get('/hr/attendance/today-all'); }
  async bulkManualHrAttendance(data) { return this.post('/hr/attendance/bulk-manual', data); }
  async createAttendanceRegularization(data) { return this.post('/hr/attendance/regularizations', data); }
  async listAttendanceRegularizations(params) { return this.get('/hr/attendance/regularizations', params); }
  async reviewAttendanceRegularization(id, decision, reviewNotes) {
    return this.post(`/hr/attendance/regularizations/${id}/review`, { decision, reviewNotes });
  }

  // ─── HR: Leave ──────────────────────────────────────────────────────────────────
  async createHrLeaveRequest(data) { return this.post('/hr/leave/requests', data); }
  async cancelHrLeaveRequest(id) { return this.post(`/hr/leave/requests/${id}/cancel`); }
  async approveHrLeaveRequest(id) { return this.post(`/hr/leave/requests/${id}/approve`); }
  async rejectHrLeaveRequest(id, reason) { return this.post(`/hr/leave/requests/${id}/reject`, { reason }); }
  async listHrLeaveRequests(params) { return this.get('/hr/leave/requests', params); }
  async getMyLeaveBalances(year) { return this.get('/hr/leave/my-balances', { year }); }
  async getHrLeaveBalances(employeeId, year) { return this.get(`/hr/leave/balances/${employeeId}`, { year }); }
  async getHrLeaveTypes() { return this.get('/hr/leave/types'); }
  async createHrLeaveType(data) { return this.post('/hr/leave/types', data); }
  async updateHrLeaveType(id, data) { return this.put(`/hr/leave/types/${id}`, data); }
  async getHrHolidays() { return this.get('/hr/leave/holidays'); }
  async createHrHoliday(data) { return this.post('/hr/leave/holidays', data); }
  async deleteHrHoliday(id) { return this.delete(`/hr/leave/holidays/${id}`); }

  // ─── HR: Payroll ────────────────────────────────────────────────────────────────
  async getMyPayslips() { return this.get('/hr/payroll/my-payslips'); }
  async getHrPayslip(id) { return this.get(`/hr/payroll/payslips/${id}`); }
  async downloadHrPayslipPdf(id) {
    return this._downloadPdf(`${this.baseURL}/hr/payroll/payslips/${id}/pdf`, `payslip-${id}.pdf`);
  }
  async listHrPayrollRuns(params) { return this.get('/hr/payroll/runs', params); }
  async getHrPayrollRun(id) { return this.get(`/hr/payroll/runs/${id}`); }
  async createHrPayrollRun(periodMonth, periodYear) { return this.post('/hr/payroll/runs', { periodMonth, periodYear }); }
  async processHrPayrollRun(id) { return this.post(`/hr/payroll/runs/${id}/process`); }
  async approveHrPayrollRun(id) { return this.post(`/hr/payroll/runs/${id}/approve`); }
  async markHrPayrollRunPaid(id, options) { return this.post(`/hr/payroll/runs/${id}/mark-paid`, options || {}); }
}

const apiService = new ApiService();
export default apiService;
