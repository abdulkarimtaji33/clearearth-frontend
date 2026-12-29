import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  Box,
  Checkbox,
  FormControlLabel,
  Card,
  CardContent,
  Typography,
  Button,
  TextField,
  MenuItem,
  Alert,
  CircularProgress,
  Autocomplete,
  Divider,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from '@mui/material';
import { Formik } from 'formik';
import * as Yup from 'yup';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { IconArrowLeft, IconPlus, IconTrash, IconFileDownload } from '@tabler/icons-react';
import PageContainer from '../../../components/container/PageContainer';
import UomSelectField from '../../../components/erp/UomSelectField';
import apiService from '../../../services/api';
import TermsOrderSelector from '../../../components/erp/TermsOrderSelector';
import CascadingAccountSelect from '../../../components/erp/CascadingAccountSelect';
import { filterActiveByType } from '../../../utils/accountTree';
import { useAuth } from '../../../context/AuthContext';
import { canChangeRecordStatus, formatStatusLabel } from '../../../utils/recordStatus';
import { billListPath } from '../../../utils/purchaseBills';

import CurrencySelect from '../../../components/erp/CurrencySelect';
import { baseCurrency } from '../../../utils/currency';
import useScrollToNewRow from '../../../utils/useScrollToNewRow';


const initialItem = () => ({
  productServiceId: null,
  itemDescription: '',
  quantity: '',
  unitOfMeasure: '',
  price: '',
  total: '',
  vatApplicable: true,
});

const quotationListPath = (companyId, supplierId) => {
  if (companyId) return '/erp/client-purchase-quotations';
  if (supplierId) return '/erp/vendor-purchase-quotations';
  return '/erp/client-purchase-quotations';
};

const PurchaseOrderForm = () => {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, hasPermission } = useAuth();
  const canChangeStatus = canChangeRecordStatus(user, hasPermission, 'purchase_orders.approve');
  const supplierIdFromUrl = searchParams.get('supplierId') ? parseInt(searchParams.get('supplierId'), 10) : null;
  const companyIdFromUrl = searchParams.get('companyId') ? parseInt(searchParams.get('companyId'), 10) : null;
  const sideFromUrl = searchParams.get('side');
  const dealIdFromUrl = searchParams.get('dealId') ? parseInt(searchParams.get('dealId'), 10) : null;
  const workOrderIdFromUrl = searchParams.get('workOrderId') ? parseInt(searchParams.get('workOrderId'), 10) : null;
  const billFromUrl = searchParams.get('bill') === '1';
  const [isBillMode, setIsBillMode] = useState(billFromUrl);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [deals, setDeals] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [termsAndConditions, setTermsAndConditions] = useState([]);
  const [addTermsDialogOpen, setAddTermsDialogOpen] = useState(false);
  const [savingTerms, setSavingTerms] = useState(false);
  const [newTermsValues, setNewTermsValues] = useState({ title: '', content: '', category: '' });
  const [newTermsErrors, setNewTermsErrors] = useState({});
  const setFieldValueRef = useRef(null);
  const valuesRef = useRef({});
  const [dropdowns, setDropdowns] = useState({ purchaseOrderStatus: [], unitsOfMeasure: [] });
  const [items, setItems] = useState([initialItem()]);
  useScrollToNewRow(items.length);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [expenseAccounts, setExpenseAccounts] = useState([]);
  const [tenantCompanyName, setTenantCompanyName] = useState('Clear Earth Recycling LLC');
  const [initialValues, setInitialValues] = useState({
    dealId: dealIdFromUrl || null,
    companyId: companyIdFromUrl || null,
    supplierId: supplierIdFromUrl || null,
    poDate: new Date().toISOString().split('T')[0],
    currency: baseCurrency(),
    expectedDelivery: '',
    expenseAccountId: '',
    status: supplierIdFromUrl ? 'approved' : 'new',
    termsAndConditionsIds: [],
  });

  const isEdit = Boolean(id);
  const isVendorSide = sideFromUrl === 'vendor' || Boolean(supplierIdFromUrl);

  const fetchData = useCallback(async () => {
    try {
      const [dealsRes, companiesRes, suppliersRes, productsRes, termsRes, dropdownRes] = await Promise.all([
        apiService.getDeals({ pageSize: 500 }),
        apiService.getCompanies({ pageSize: 500 }),
        apiService.getSuppliers({ pageSize: 500 }),
        apiService.getAllProducts({ status: 'active' }),
        apiService.getTermsAndConditions({ pageSize: 500, status: 'active' }),
        apiService.getAllDropdowns(),
      ]);
      apiService.getChartOfAccounts({}).then((res) => {
        if (res.success) {
          const list = Array.isArray(res.data) ? res.data : res.data?.items || [];
          setExpenseAccounts(filterActiveByType(list, 'expense'));
        }
      }).catch(() => {});
      if (dealsRes.success) setDeals(Array.isArray(dealsRes.data) ? dealsRes.data : []);
      if (companiesRes.success) setCompanies(Array.isArray(companiesRes.data) ? companiesRes.data : []);
      if (suppliersRes.success) setSuppliers(Array.isArray(suppliersRes.data) ? suppliersRes.data : []);
      if (productsRes.success) setProducts(Array.isArray(productsRes.data) ? productsRes.data : []);
      if (termsRes.success) setTermsAndConditions(Array.isArray(termsRes.data) ? termsRes.data : []);
      if (dropdownRes.success) {
        setDropdowns({
          purchaseOrderStatus: dropdownRes.data.purchase_order_status || [],
          unitsOfMeasure: dropdownRes.data.units_of_measure || [],
        });
      }
    } catch (err) {
      console.error(err);
    }
  }, []);

  const fetchPO = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiService.getPurchaseOrder(id);
      if (res.success) {
        const po = res.data;
        setIsBillMode(po.document_type === 'bill' || billFromUrl);
        setInitialValues({
          dealId: po.deal_id || null,
          companyId: po.company_id || null,
          supplierId: po.supplier_id || null,
          poDate: po.po_date || new Date().toISOString().split('T')[0],
          currency: po.currency || 'AED',
          expectedDelivery: po.expected_delivery || '',
          expenseAccountId: po.expense_account_id ? String(po.expense_account_id) : '',
          status: po.status || 'new',
          termsAndConditionsIds: (po.terms || []).map((t) => t.id),
        });
        if (po.items && po.items.length > 0) {
          setItems(
            po.items.map((it) => ({
              productServiceId: it.product_service_id || null,
              itemDescription: it.item_description || '',
              quantity: String(it.quantity ?? ''),
              unitOfMeasure: it.unit_of_measure || it.productService?.unit_of_measure || '',
              price: String(it.price ?? ''),
              total: String(it.total ?? ''),
              vatApplicable: !(it.vat_applicable === false || it.vat_applicable === 0),
            }))
          );
        } else {
          setItems([initialItem()]);
        }
      }
    } catch (err) {
      setError(err.message || 'Failed to load purchase order');
    } finally {
      setLoading(false);
    }
  }, [id, billFromUrl]);

  const applyDealPreFill = useCallback((deal, supplierIdOverride) => {
    if (!deal) return;
    const isOtp = deal.deal_type === 'offer_to_purchase';
    const useDownstreamSupplier = supplierIdOverride != null;
    setInitialValues((prev) => ({
      ...prev,
      dealId: deal.id,
      currency: deal.currency || prev.currency || 'AED',
      ...(useDownstreamSupplier
        ? { supplierId: supplierIdOverride, companyId: null }
        : isOtp
          ? { companyId: deal.company_id || null, supplierId: null }
          : { supplierId: deal.supplier_id || null, companyId: null }),
      termsAndConditionsIds: (deal.termsList && deal.termsList.length > 0)
        ? deal.termsList.map((t) => t.id)
        : (deal.termsAndConditions?.id ? [deal.termsAndConditions.id] : []),
    }));
    if (deal.items && deal.items.length > 0) {
      setItems(
        deal.items.map((it) => ({
          productServiceId: it.product_service_id || null,
          itemDescription: it.notes || '',
          quantity: String(it.quantity ?? ''),
          unitOfMeasure: it.unit_of_measure || it.productService?.unit_of_measure || '',
          price: String(it.unit_price ?? ''),
          total: String(it.line_total ?? ''),
          vatApplicable: !(it.vat_applicable === false || it.vat_applicable === 0),
        }))
      );
    }
  }, []);

  const fetchDealForPreFill = useCallback(async (dealId, { supplierId, companyId } = {}) => {
    if (!dealId) return;
    try {
      const res = await apiService.getDeal(dealId);
      if (res.success && res.data) {
        applyDealPreFill(res.data, supplierId ?? undefined);
        if (companyId != null) {
          setInitialValues((prev) => ({ ...prev, companyId, supplierId: null }));
        }
      }
    } catch (err) {
      console.error(err);
    }
  }, [applyDealPreFill]);

  useEffect(() => {
    if (!isEdit || !id || isBillMode) return;
    (async () => {
      try {
        const res = await apiService.getPurchaseOrder(id);
        const po = res.data;
        if (
          res.success
          && po?.company_id
          && String(po.document_type || 'quotation').toLowerCase() === 'quotation'
        ) {
          navigate(`/erp/purchase-orders/view/${id}`, { replace: true });
        }
      } catch (_) {
        /* keep form if load fails */
      }
    })();
  }, [isEdit, id, isBillMode, navigate]);

  useEffect(() => {
    apiService.getTenant().then((res) => {
      if (res.success) {
        setTenantCompanyName(res.data?.company_name || res.data?.name || 'Clear Earth Recycling LLC');
      }
    }).catch(() => {});
    fetchData();
    if (isEdit) fetchPO();
    else if (dealIdFromUrl) {
      fetchDealForPreFill(dealIdFromUrl, {
        supplierId: supplierIdFromUrl ?? undefined,
        companyId: companyIdFromUrl ?? undefined,
      });
      if (billFromUrl) {
        setIsBillMode(true);
        setInitialValues((prev) => ({
          ...prev,
          supplierId: supplierIdFromUrl || (companyIdFromUrl ? null : prev.supplierId),
          companyId: companyIdFromUrl || (supplierIdFromUrl ? null : prev.companyId),
          status: 'approved',
        }));
      }
    } else if (supplierIdFromUrl) {
      setInitialValues((prev) => ({ ...prev, supplierId: supplierIdFromUrl, companyId: null, status: 'approved' }));
    } else if (companyIdFromUrl) {
      setInitialValues((prev) => ({ ...prev, companyId: companyIdFromUrl, supplierId: null, status: billFromUrl ? 'approved' : prev.status }));
    }
  }, [fetchData, isEdit, fetchPO, supplierIdFromUrl, companyIdFromUrl, dealIdFromUrl, billFromUrl, fetchDealForPreFill]);

  const handleItemChange = (index, field, value) => {
    const newItems = [...items];
    newItems[index] = { ...newItems[index], [field]: value };
    if (field === 'quantity' || field === 'price') {
      const qty = parseFloat(newItems[index].quantity) || 0;
      const price = parseFloat(newItems[index].price) || 0;
      newItems[index].total = (qty * price).toFixed(2);
    }
    setItems(newItems);
  };

  const handleProductSelect = (index, product) => {
    const newItems = [...items];
    newItems[index].productServiceId = product?.id || null;
    if (product?.price) newItems[index].price = String(product.price);
    newItems[index].unitOfMeasure = product?.unit_of_measure || '';
    const qty = parseFloat(newItems[index].quantity) || 0;
    const price = parseFloat(newItems[index].price) || 0;
    newItems[index].total = (qty * price).toFixed(2);
    setItems(newItems);
  };

  const handleCreateTerms = async () => {
    const errors = {};
    if (!newTermsValues.title?.trim()) errors.title = 'Required';
    if (!newTermsValues.content?.trim()) errors.content = 'Required';
    setNewTermsErrors(errors);
    if (Object.keys(errors).length > 0) return;

    try {
      setSavingTerms(true);
      const res = await apiService.createTermsAndConditions({
        title: newTermsValues.title.trim(),
        content: newTermsValues.content.trim(),
        category: newTermsValues.category?.trim() || undefined,
        isDefault: false,
        status: 'active',
      });
      const created = res.data;
      setTermsAndConditions((prev) => [...prev, created]);
      const currentIds = valuesRef.current?.termsAndConditionsIds || [];
      setFieldValueRef.current?.('termsAndConditionsIds', [...currentIds, created.id]);
      setNewTermsValues({ title: '', content: '', category: '' });
      setAddTermsDialogOpen(false);
      setNewTermsErrors({});
    } catch (err) {
      setNewTermsErrors({ submit: err.message || 'Failed to create terms and conditions' });
    } finally {
      setSavingTerms(false);
    }
  };

  const handleSubmit = async (values) => {
    const invalidItems = items.filter(
      (it) => !it.productServiceId || !it.quantity?.toString().trim() || !it.unitOfMeasure?.toString().trim() || !it.price?.toString().trim() || !it.total?.toString().trim()
    );
    if (invalidItems.length > 0) {
      setError('All items must have Item, Quantity, UOM, Price, and Total');
      return;
    }
    try {
      setError('');
      const isVendorQuotation = !isBillMode && Boolean(values.supplierId);
      const isClientQuotation = !isBillMode && Boolean(values.companyId);
      const payload = {
        dealId: values.dealId || null,
        companyId: values.companyId || null,
        supplierId: values.supplierId || null,
        poDate: values.poDate,
        currency: values.currency || 'AED',
        expectedDelivery: values.expectedDelivery || null,
        expenseAccountId: values.expenseAccountId ? Number(values.expenseAccountId) : null,
        ...(canChangeStatus && isClientQuotation ? { status: values.status } : {}),
        termsAndConditionsIds: values.termsAndConditionsIds,
        documentType: isBillMode ? 'bill' : 'quotation',
        workOrderId: workOrderIdFromUrl || null,
        items: items.map((it) => ({
          productServiceId: it.productServiceId,
          itemDescription: it.itemDescription || null,
          quantity: String(it.quantity),
          unitOfMeasure: it.unitOfMeasure?.toString().trim() || null,
          price: String(it.price),
          total: String(it.total),
          vatApplicable: it.vatApplicable !== false,
        })),
      };
      let savedPo;
      if (isEdit) {
        const res = await apiService.updatePurchaseOrder(id, payload);
        savedPo = res.data;
        setSuccess(isBillMode ? 'Purchase bill updated' : 'Purchase quotation updated');
      } else {
        const res = await apiService.createPurchaseOrder(payload);
        savedPo = res.data;
        setSuccess(isBillMode ? 'Purchase bill created' : 'Purchase quotation created');
      }

      const poId = savedPo?.id || (isEdit ? Number(id) : null);
      const isVendorPo = !isBillMode && (isVendorSide || Boolean(values.supplierId));
      if (poId && !isBillMode && isClientQuotation) {
        navigate(`/erp/purchase-orders/view/${poId}`);
      } else if (poId && isBillMode) {
        navigate(`/erp/purchase-orders/view/${poId}`);
      } else if (poId && isVendorPo) {
        navigate(`/erp/purchase-orders/view/${poId}`);
      } else {
        const listPath = isBillMode
          ? billListPath({ company_id: values.companyId, supplier_id: values.supplierId })
          : quotationListPath(values.companyId, values.supplierId);
        setTimeout(() => navigate(listPath), 1500);
      }
    } catch (err) {
      setError(err.message || 'Save failed');
    }
  };

  if (isEdit && loading) {
    return (
      <PageContainer>
        <Box display="flex" justifyContent="center" py={8}>
          <CircularProgress />
        </Box>
      </PageContainer>
    );
  }

  const isClientBill = isBillMode && Boolean(initialValues.companyId);
  const isVendorQuotationForm = !isBillMode && (isVendorSide || Boolean(initialValues.supplierId && !initialValues.companyId));
  const pageTitle = isBillMode
    ? (isEdit
      ? (isClientBill ? 'Edit Client Purchase Bill' : 'Edit Vendor Purchase Bill')
      : (isClientBill ? 'Create Client Purchase Bill' : 'Create Vendor Purchase Bill'))
    : (isEdit
      ? 'Edit Purchase Quotation'
      : (isVendorQuotationForm ? 'Create Vendor Purchase Order' : (sideFromUrl === 'client' ? 'Create Client Purchase Quotation' : 'Create Purchase Quotation')));
  const pageDesc = isBillMode
    ? 'Adjust quantities on the purchase bill; totals recalculate automatically'
    : (isEdit ? 'Set status to Approved to download a purchase order PDF' : 'After approval, download PDF is a purchase order');

  const billSubtotal = items.reduce((sum, it) => sum + (parseFloat(it.total) || 0), 0);

  const handlePdf = async () => {
    if (!id) return;
    try {
      setPdfLoading(true);
      await apiService.downloadPurchaseOrderPdf(id);
    } catch (err) {
      setError(err.message || 'PDF download failed');
    } finally {
      setPdfLoading(false);
    }
  };

  return (
    <PageContainer title={pageTitle} description={pageDesc}>
      <Box>
        <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={2} mb={3} flexWrap="wrap" gap={2}>
          <Stack direction="row" alignItems="center" spacing={2}>
            <Button startIcon={<IconArrowLeft />} onClick={() => navigate(isBillMode ? billListPath({ company_id: initialValues.companyId, supplier_id: initialValues.supplierId }) : quotationListPath(initialValues.companyId, initialValues.supplierId))} size="small">
              Back
            </Button>
            <Box>
              <Typography variant="h4" fontWeight={700}>
                {pageTitle}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {pageDesc}
              </Typography>
            </Box>
          </Stack>
          {isBillMode && isEdit && (
            <Button
              variant="outlined"
              startIcon={pdfLoading ? <CircularProgress size={16} /> : <IconFileDownload size={18} />}
              onClick={handlePdf}
              disabled={pdfLoading}
              sx={{ borderRadius: 2 }}
            >
              Download purchase bill PDF
            </Button>
          )}
        </Stack>

        {error && <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError('')}>{error}</Alert>}
        {success && <Alert severity="success" sx={{ mb: 3 }}>{success}</Alert>}

        <Formik
          initialValues={initialValues}
          validationSchema={Yup.object({
            companyId: Yup.number().nullable(),
            supplierId: Yup.number().nullable(),
            poDate: Yup.string().trim().required('Date is required'),
            status: Yup.string().trim().required('Status is required'),
          }).test('party', 'Select client (company) or supplier', function (vals) {
            if (isVendorSide && !isBillMode) {
              if (vals.supplierId != null) return true;
              return this.createError({ path: 'supplierId', message: 'Select supplier (vendor)' });
            }
            if (vals.companyId != null || vals.supplierId != null) return true;
            return this.createError({ path: 'companyId', message: 'Select client (company) or supplier' });
          })}
          enableReinitialize
          onSubmit={handleSubmit}
        >
          {({ values, errors, touched, handleChange, handleBlur, handleSubmit, setFieldValue }) => {
            setFieldValueRef.current = setFieldValue;
            valuesRef.current = values;
            return (
            <form onSubmit={handleSubmit}>
              <Card elevation={0} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 3, mb: 3 }}>
                <CardContent sx={{ p: { xs: 3, sm: 4, md: 5 } }}>
                  <Typography variant="h5" fontWeight={600} mb={3}>{isBillMode ? 'Purchase Bill Details' : (isVendorQuotationForm ? 'Vendor Purchase Order Details' : 'Purchase Quotation Details')}</Typography>
                  <Divider sx={{ mb: 3 }} />

                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                    <Autocomplete
                      fullWidth
                      options={deals}
                      getOptionLabel={(opt) => opt.title || opt.deal_number || ''}
                      value={deals.find((d) => d.id === values.dealId) || null}
                      onChange={(_, v) => {
                        setFieldValue('dealId', v?.id || null);
                        if (v?.id) fetchDealForPreFill(v.id);
                      }}
                      disabled={isBillMode}
                      renderInput={(params) => (
                        <TextField {...params} label="Link to Deal (Optional)" placeholder="Select deal to copy items & terms..." sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }} />
                      )}
                      isOptionEqualToValue={(a, b) => a?.id === b?.id}
                    />

                    {(isVendorSide && !values.companyId) || (values.supplierId && !values.companyId) ? (
                      <TextField
                        fullWidth
                        label="Client (buyer)"
                        value={tenantCompanyName}
                        disabled
                        helperText="Default client for direct vendor purchase orders"
                        sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                      />
                    ) : (
                      <Autocomplete
                        fullWidth
                        options={companies}
                        getOptionLabel={(opt) => opt.company_name || ''}
                        value={companies.find((c) => c.id === values.companyId) || null}
                        onChange={(_, v) => {
                          setFieldValue('companyId', v?.id || null);
                          setFieldValue('supplierId', null);
                          setFieldValue('status', 'new');
                        }}
                        disabled={isBillMode}
                        renderInput={(params) => (
                          <TextField
                            {...params}
                            label="Client (company)"
                            placeholder="Offer to purchase: quotation to client"
                            helperText={(errors.companyId && typeof errors.companyId === 'string' ? errors.companyId : null) || 'Pick the client company, or use supplier below — not both'}
                            error={Boolean(errors.companyId)}
                            sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                          />
                        )}
                        isOptionEqualToValue={(a, b) => a?.id === b?.id}
                      />
                    )}

                    <Autocomplete
                      fullWidth
                      options={suppliers}
                      getOptionLabel={(opt) => opt.company_name || ''}
                      value={suppliers.find((s) => s.id === values.supplierId) || null}
                      onChange={(_, v) => {
                        setFieldValue('supplierId', v?.id || null);
                        if (!isVendorSide) setFieldValue('companyId', null);
                        setFieldValue('status', v?.id ? 'approved' : (isVendorSide ? 'approved' : 'new'));
                      }}
                      disabled={isBillMode}
                      renderInput={(params) => (
                        <TextField
                          {...params}
                          label="Supplier (vendor)"
                          placeholder="Downstream / vendor purchase quotation"
                          required={isVendorSide && !isBillMode}
                          error={Boolean(isVendorSide && !isBillMode && errors.supplierId)}
                          helperText={
                            (isVendorSide && !isBillMode && errors.supplierId && typeof errors.supplierId === 'string' ? errors.supplierId : null)
                            || (isVendorSide ? 'Select the vendor you are purchasing from' : undefined)
                          }
                          sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                        />
                      )}
                      isOptionEqualToValue={(a, b) => a?.id === b?.id}
                    />

                    <TextField
                      fullWidth
                      label="Date (Required)"
                      name="poDate"
                      type="date"
                      value={values.poDate}
                      onChange={handleChange}
                      onBlur={handleBlur}
                      required
                      error={touched.poDate && Boolean(errors.poDate)}
                      helperText={touched.poDate && errors.poDate}
                      InputLabelProps={{ shrink: true }}
                      sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 }, maxWidth: 280 }}
                    />

                    <CurrencySelect fullWidth label="Currency" name="currency" value={values.currency || 'AED'} onChange={handleChange} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 }, maxWidth: 280 }} />

                    <TextField
                      fullWidth
                      label="Expected Delivery (Optional)"
                      name="expectedDelivery"
                      value={values.expectedDelivery}
                      onChange={handleChange}
                      sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                    />

                    {expenseAccounts.length > 0 && (
                      <CascadingAccountSelect
                        accounts={expenseAccounts}
                        value={values.expenseAccountId}
                        onChange={(accId) => setFieldValue('expenseAccountId', accId)}
                        size="medium"
                        parentLabel="Expense head (optional)"
                        childLabel="Expense sub-head"
                        helperText="Optional, and not needed to approve. Nothing is posted when the PO is approved. Accounts can pick or change the head when the supplier's bill is recorded in Vendor Bills."
                      />
                    )}

                    {!isBillMode && values.supplierId && (
                      <TextField
                        fullWidth
                        label="Status"
                        value="Approved"
                        disabled
                        helperText="Vendor purchase quotations are auto-approved on creation"
                        sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                      />
                    )}
                    {!isBillMode && values.companyId && (
                      canChangeStatus ? (
                        <TextField
                          fullWidth
                          select
                          label="Status (Required)"
                          name="status"
                          value={values.status || 'new'}
                          onChange={handleChange}
                          onBlur={handleBlur}
                          required
                          error={touched.status && Boolean(errors.status)}
                          helperText={(touched.status && errors.status) || 'Approved → PDF is a purchase order'}
                          sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                          SelectProps={{ MenuProps: { PaperProps: { sx: { maxHeight: 300 } } } }}
                        >
                          {(dropdowns.purchaseOrderStatus?.length ? dropdowns.purchaseOrderStatus : [
                            { id: 1, value: 'new', display_name: 'New' },
                            { id: 2, value: 'sent', display_name: 'Sent' },
                            { id: 3, value: 'rejected', display_name: 'Rejected' },
                          ])
                            .filter((s) => !['approved', 'pending_approval'].includes(s.value))
                            .map((s) => (
                              <MenuItem key={s.id} value={s.value}>{s.display_name}</MenuItem>
                            ))}
                          {values.status === 'pending_approval' && (
                            <MenuItem value="pending_approval" disabled>Pending Approval</MenuItem>
                          )}
                          {values.status === 'approved' && (
                            <MenuItem value="approved" disabled>Approved</MenuItem>
                          )}
                        </TextField>
                      ) : (
                        <TextField
                          fullWidth
                          label="Status"
                          value={formatStatusLabel(values.status || 'new')}
                          disabled
                          helperText="Status is managed through the approval workflow"
                          sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                        />
                      )
                    )}
                  </Box>
                </CardContent>
              </Card>

              <Card elevation={0} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 3, mb: 3 }}>
                <CardContent sx={{ p: { xs: 3, sm: 4, md: 5 } }}>
                  <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
                    <Typography variant="h5" fontWeight={600}>Items</Typography>
                    {!isBillMode && (
                      <Button startIcon={<IconPlus />} variant="outlined" size="small" onClick={() => setItems([...items, initialItem()])} sx={{ borderRadius: 2 }}>
                        Add Item
                      </Button>
                    )}
                  </Box>
                  <Divider sx={{ mb: 3 }} />

                  <TableContainer>
                    <Table size="small">
                      <TableHead>
                        <TableRow sx={{ backgroundColor: 'action.hover' }}>
                          <TableCell sx={{ fontWeight: 600 }}>Item (Required)</TableCell>
                          <TableCell sx={{ fontWeight: 600 }}>Description</TableCell>
                          <TableCell sx={{ fontWeight: 600 }}>Quantity (Required)</TableCell>
                          <TableCell sx={{ fontWeight: 600 }}>UOM (Required)</TableCell>
                          <TableCell sx={{ fontWeight: 600 }}>Price (Required)</TableCell>
                          <TableCell sx={{ fontWeight: 600 }}>Total (Required)</TableCell>
                          <TableCell sx={{ fontWeight: 600 }}>VAT</TableCell>
                          <TableCell width={60}></TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {items.map((row, idx) => (
                          <TableRow key={idx} data-line-item>
                            <TableCell>
                              <Autocomplete
                                size="small"
                                options={products}
                                getOptionLabel={(opt) => opt.name || ''}
                                value={products.find((p) => p.id === row.productServiceId) || null}
                                onChange={(_, v) => handleProductSelect(idx, v)}
                                disabled={isBillMode}
                                renderInput={(params) => <TextField {...params} placeholder="Select item" />}
                                isOptionEqualToValue={(a, b) => a?.id === b?.id}
                                sx={{ minWidth: 200 }}
                                ListboxProps={{ style: { maxHeight: '320px', overflowY: 'auto' } }}
                              />
                            </TableCell>
                            <TableCell>
                              <TextField
                                size="small"
                                fullWidth
                                placeholder="Brief description"
                                value={row.itemDescription}
                                onChange={(e) => handleItemChange(idx, 'itemDescription', e.target.value)}
                                disabled={isBillMode}
                                inputProps={{ maxLength: 500 }}
                                sx={{ minWidth: 180 }}
                              />
                            </TableCell>
                            <TableCell>
                              <TextField
                                size="small"
                                type="number"
                                placeholder="Qty"
                                value={row.quantity}
                                onChange={(e) => handleItemChange(idx, 'quantity', e.target.value)}
                                sx={{ width: 90 }}
                                inputProps={{ min: 0, step: 'any' }}
                              />
                            </TableCell>
                            <TableCell>
                              <UomSelectField
                                value={row.unitOfMeasure || ''}
                                onChange={(v) => handleItemChange(idx, 'unitOfMeasure', v)}
                                unitsOfMeasure={dropdowns.unitsOfMeasure || []}
                                onUnitsChange={(next) => setDropdowns((d) => ({ ...d, unitsOfMeasure: next }))}
                                disabled={isBillMode}
                                minWidth={110}
                              />
                            </TableCell>
                            <TableCell>
                              <TextField
                                size="small"
                                type="number"
                                placeholder="Price"
                                value={row.price}
                                onChange={(e) => handleItemChange(idx, 'price', e.target.value)}
                                disabled={isBillMode}
                                sx={{ width: 100 }}
                                inputProps={{ min: 0, step: 0.01 }}
                              />
                            </TableCell>
                            <TableCell>
                              <TextField
                                size="small"
                                type="number"
                                placeholder="Total"
                                value={row.total}
                                onChange={(e) => handleItemChange(idx, 'total', e.target.value)}
                                disabled={isBillMode}
                                sx={{ width: 100 }}
                                inputProps={{ min: 0, step: 0.01 }}
                              />
                            </TableCell>
                            <TableCell>
                              <FormControlLabel
                                sx={{ m: 0, whiteSpace: 'nowrap' }}
                                control={(
                                  <Checkbox
                                    size="small"
                                    checked={row.vatApplicable !== false}
                                    disabled={isBillMode}
                                    onChange={(e) => handleItemChange(idx, 'vatApplicable', e.target.checked)}
                                  />
                                )}
                                label={<Typography variant="body2">{row.vatApplicable === false ? 'No VAT' : 'VAT applies'}</Typography>}
                              />
                            </TableCell>
                            <TableCell>
                              {!isBillMode && (
                                <IconButton size="small" onClick={() => setItems(items.filter((_, i) => i !== idx))} color="error" disabled={items.length <= 1}>
                                  <IconTrash size={18} />
                                </IconButton>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                  {isBillMode && (
                    <Stack direction="row" justifyContent="flex-end" mt={2}>
                      <Typography variant="subtitle1" fontWeight={700}>
                        Bill subtotal: {values.currency || 'AED'} {billSubtotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </Typography>
                    </Stack>
                  )}
                </CardContent>
              </Card>

              <Card elevation={0} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 3, mb: 3 }}>
                <CardContent sx={{ p: { xs: 3, sm: 4, md: 5 } }}>
                  <Typography variant="h5" fontWeight={600} mb={3}>Terms & Conditions (Optional)</Typography>
                  <Divider sx={{ mb: 3 }} />
                  <Box position="relative">
                    <TermsOrderSelector
                      options={termsAndConditions}
                      value={values.termsAndConditionsIds || []}
                      onChange={(ids) => setFieldValue('termsAndConditionsIds', ids)}
                    />
                    <Box
                      sx={{
                        position: 'absolute',
                        top: -8,
                        right: 12,
                        backgroundColor: 'background.paper',
                        px: 1,
                        zIndex: 1,
                      }}
                    >
                      <Button
                        size="small"
                        onClick={() => {
                          setError('');
                          setAddTermsDialogOpen(true);
                        }}
                        sx={{
                          textTransform: 'none',
                          fontSize: '0.75rem',
                          fontWeight: 500,
                          minWidth: 'auto',
                          px: 0.5,
                          py: 0,
                          color: 'primary.main',
                          '&:hover': {
                            backgroundColor: 'transparent',
                            textDecoration: 'underline',
                          },
                        }}
                      >
                        + Add New
                      </Button>
                    </Box>
                  </Box>
                </CardContent>
              </Card>

              <Box sx={{ display: 'flex', gap: 2 }}>
                <Button type="submit" variant="contained" size="large" sx={{ borderRadius: 2 }}>
                  {isEdit ? 'Update' : 'Create'} {isBillMode ? (isClientBill ? 'Client Purchase Bill' : 'Vendor Purchase Bill') : (isVendorQuotationForm ? 'Vendor Purchase Order' : 'Purchase Quotation')}
                </Button>
                <Button variant="outlined" size="large" onClick={() => navigate(quotationListPath(values.companyId, values.supplierId))} sx={{ borderRadius: 2 }}>
                  Cancel
                </Button>
              </Box>
            </form>
            );
          }}
        </Formik>

        <Dialog open={addTermsDialogOpen} onClose={() => setAddTermsDialogOpen(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
          <DialogTitle>
            <Typography variant="h4" fontWeight={700}>Add Terms & Conditions</Typography>
          </DialogTitle>
          <DialogContent>
            {newTermsErrors.submit && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>{newTermsErrors.submit}</Alert>}
            <Stack spacing={2.5} sx={{ pt: 1 }}>
              <TextField
                fullWidth
                label="Title"
                required
                value={newTermsValues.title}
                onChange={(e) => setNewTermsValues((v) => ({ ...v, title: e.target.value }))}
                error={Boolean(newTermsErrors.title)}
                helperText={newTermsErrors.title}
                placeholder="e.g. Standard Purchase Terms"
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
              <TextField
                fullWidth
                label="Category (Optional)"
                value={newTermsValues.category}
                onChange={(e) => setNewTermsValues((v) => ({ ...v, category: e.target.value }))}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
              <TextField
                fullWidth
                label="Content"
                required
                multiline
                minRows={5}
                value={newTermsValues.content}
                onChange={(e) => setNewTermsValues((v) => ({ ...v, content: e.target.value }))}
                error={Boolean(newTermsErrors.content)}
                helperText={newTermsErrors.content}
                placeholder="Enter the full terms and conditions text..."
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 3 }}>
            <Button onClick={() => { setAddTermsDialogOpen(false); setNewTermsErrors({}); }} sx={{ minWidth: 120, borderRadius: 2 }}>Cancel</Button>
            <Button variant="contained" disabled={savingTerms} onClick={handleCreateTerms} sx={{ minWidth: 150, borderRadius: 2 }}>
              {savingTerms ? 'Creating...' : 'Create & Select'}
            </Button>
          </DialogActions>
        </Dialog>
      </Box>
    </PageContainer>
  );
};

export default PurchaseOrderForm;
