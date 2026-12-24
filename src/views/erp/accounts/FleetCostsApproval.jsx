import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert, Box, Button, Checkbox, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, IconButton, Link, Paper, Stack, Tab, Table, TableBody,
  TableCell, TableContainer, TableHead, TablePagination, TableRow, Tabs, TextField, Tooltip, Typography,
} from '@mui/material';
import { IconCheck, IconPaperclip, IconX } from '@tabler/icons-react';
import { useNavigate } from 'react-router';
import PageContainer from '../../../components/container/PageContainer';
import CascadingAccountSelect from '../../../components/erp/CascadingAccountSelect';
import PayeeSelect, { rememberPayee } from '../../../components/erp/PayeeSelect';
import PaymentRecordingFields from '../../../components/erp/PaymentRecordingFields';
import apiService from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import { filterActiveByType, isPostable, overdrawInfo } from '../../../utils/accountTree';
import { baseCurrency } from '../../../utils/currency';
import { PAYMENT_METHOD_OPTIONS } from '../../../constants/paymentMethods';
import { ACCOUNTS_STATUS, Kpi, PageHeader, PlateBadge, ReasonDialog, StatusChip, errText, fmtDate, fmtMoney, fmtNum } from '../fleet/fleetShared';

const KIND_LABEL = { fuel: 'Fuel', service: 'Service', other: 'Other' };
const num = (v) => { const n = parseFloat(String(v).replace(/,/g, '')); return Number.isFinite(n) ? n : 0; };

const FleetCostsApproval = () => {
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const canApprove = hasPermission('accounting.update');
  const [tab, setTab] = useState('pending');
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState(null);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [approving, setApproving] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [form, setForm] = useState({});
  const [negativeOk, setNegativeOk] = useState(false);
  const [saving, setSaving] = useState(false);
  const [allAccounts, setAllAccounts] = useState([]);
  const [dialogError, setDialogError] = useState('');

  const expenseAccounts = useMemo(() => filterActiveByType(allAccounts, 'expense'), [allAccounts]);
  useEffect(() => {
    apiService.getChartOfAccounts({ withBalance: true }).then((res) => {
      if (res.success) { const list = Array.isArray(res.data) ? res.data : res.data?.items || []; setAllAccounts(list.filter((a) => a.is_active)); }
    }).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setError('');
      const res = await apiService.get('/fleet/costs', { page: page + 1, pageSize, status: tab === 'all' ? '' : tab });
      setRows(res.data || []); setTotal(res.pagination?.totalItems || 0); setSummary(res.summary || null);
    } catch (e) { setError(errText(e, 'Could not load fleet costs')); } finally { setLoading(false); }
  }, [page, pageSize, tab]);
  useEffect(() => { load(); }, [load]);

  const openApprove = (r) => {
    setApproving(r); setNegativeOk(false); setDialogError('');
    setForm({ amount: String(r.amount), expenseDate: new Date().toISOString().slice(0, 10), paidTo: '', paymentMethod: 'Bank transfer', notes: '', expenseAccountId: r.suggestedAccountId || '', paidNow: false, paymentAccountId: '' });
  };

  const approve = async () => {
    if (!form.expenseAccountId || !expenseAccounts.some((a) => String(a.id) === String(form.expenseAccountId) && isPostable(a))) { setDialogError('Select the expense account (expense head) for this cost.'); return; }
    if (form.paidNow && !form.paymentAccountId) { setDialogError('Select the bank or cash account it was paid from.'); return; }
    if (form.paidNow && overdrawInfo(allAccounts, form.paymentAccountId, num(form.amount)) && !negativeOk) { setDialogError('This payment takes the account below zero. Tick "Pay anyway" to continue.'); return; }
    try {
      setSaving(true); setDialogError('');
      await apiService.post(`/fleet/costs/${approving.kind}/${approving.id}/approve`, {
        amount: num(form.amount), expenseDate: form.expenseDate, paidTo: (form.paidTo || '').trim() || undefined, paymentMethod: form.paymentMethod || null, notes: form.notes || null,
        expenseAccountId: parseInt(form.expenseAccountId, 10), paidNow: form.paidNow || undefined, paymentAccountId: form.paidNow ? parseInt(form.paymentAccountId, 10) : undefined, confirmNegative: negativeOk || undefined,
      });
      rememberPayee(form.paidTo);
      setNotice('Cost approved and posted'); setApproving(null); load();
    } catch (e) { setDialogError(errText(e, 'Could not approve')); } finally { setSaving(false); }
  };

  const reject = async (reason) => {
    try { await apiService.post(`/fleet/costs/${rejecting.kind}/${rejecting.id}/reject`, { reason }); setNotice('Cost rejected'); setRejecting(null); load(); }
    catch (e) { setError(errText(e)); setRejecting(null); }
  };

  const head = ['Date', 'Vehicle', 'Type', 'Details', 'Amount', 'Status', ''];
  return (
    <PageContainer title="Fleet costs">
      <Box sx={{ pb: 4 }}>
        <PageHeader title="Fleet costs" subtitle="Fuel, services, fines and other vehicle costs sent by Operations. Approving a cost posts it to the ledger." />
        {summary && (
          <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' }, mb: 2 }}>
            <Kpi label="Waiting for you" value={fmtNum(summary.counts?.pending)} color="warning" hint={fmtMoney(summary.totals?.pending, 0)} onClick={() => { setTab('pending'); setPage(0); }} />
            <Kpi label="Approved" value={fmtNum(summary.counts?.approved)} color="success" hint={fmtMoney(summary.totals?.approved, 0)} onClick={() => { setTab('approved'); setPage(0); }} />
            <Kpi label="Rejected" value={fmtNum(summary.counts?.rejected)} color="error" hint={fmtMoney(summary.totals?.rejected, 0)} onClick={() => { setTab('rejected'); setPage(0); }} />
          </Box>
        )}
        {notice && <Alert severity="success" sx={{ mb: 2, borderRadius: 2 }} onClose={() => setNotice('')}>{notice}</Alert>}
        {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }} onClose={() => setError('')}>{error}</Alert>}
        <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden' }}>
          <Tabs value={tab} onChange={(_, v) => { setTab(v); setPage(0); }} sx={{ px: 1.5, borderBottom: 1, borderColor: 'divider' }}>
            {[['pending', 'Waiting'], ['approved', 'Approved'], ['rejected', 'Rejected'], ['all', 'All']].map(([k, l]) => <Tab key={k} value={k} label={l} sx={{ textTransform: 'none', fontWeight: 700 }} />)}
          </Tabs>
          <TableContainer>
            <Table size="small">
              <TableHead><TableRow>{head.map((h) => <TableCell key={h} sx={{ fontWeight: 700, fontSize: '0.7rem', textTransform: 'uppercase', color: 'text.secondary' }}>{h}</TableCell>)}</TableRow></TableHead>
              <TableBody>
                {loading && <TableRow><TableCell colSpan={head.length} align="center" sx={{ py: 5 }}><CircularProgress size={26} /></TableCell></TableRow>}
                {!loading && !rows.length && <TableRow><TableCell colSpan={head.length} align="center" sx={{ py: 5 }}><Typography fontWeight={700}>{tab === 'pending' ? 'Nothing is waiting for approval' : 'No costs here'}</Typography></TableCell></TableRow>}
                {!loading && rows.map((r) => (
                  <TableRow key={`${r.kind}-${r.id}`} hover>
                    <TableCell>{fmtDate(r.date)}</TableCell>
                    <TableCell><Stack spacing={0.4} alignItems="flex-start"><PlateBadge vehicle={r.vehicle} size="sm" /><Link component="button" underline="hover" variant="caption" onClick={() => navigate(`/erp/fleet/vehicles/${r.vehicle.id}`)}>{r.vehicle.code}</Link></Stack></TableCell>
                    <TableCell><Chip size="small" variant="outlined" label={r.kind === 'other' ? r.category : KIND_LABEL[r.kind]} /></TableCell>
                    <TableCell sx={{ maxWidth: 320 }}><Typography variant="body2" noWrap title={r.description}>{r.description}</Typography>{r.createdBy && <Typography variant="caption" color="text.secondary">sent by {r.createdBy}</Typography>}</TableCell>
                    <TableCell sx={{ fontWeight: 800 }}>{fmtMoney(r.amount)}{r.vat > 0 && <Typography variant="caption" color="text.secondary" display="block">VAT {fmtMoney(r.vat)}</Typography>}</TableCell>
                    <TableCell><StatusChip map={ACCOUNTS_STATUS} status={r.status} />{r.status === 'rejected' && <Typography variant="caption" color="error.main" display="block" sx={{ maxWidth: 200 }}>{r.rejectionReason}</Typography>}</TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      {r.fileUrl && <Tooltip title={r.fileName || 'Receipt'}><IconButton size="small" component="a" href={r.fileUrl} target="_blank" rel="noreferrer"><IconPaperclip size={16} /></IconButton></Tooltip>}
                      {canApprove && r.status === 'pending' && <Button size="small" color="success" startIcon={<IconCheck size={15} />} onClick={() => openApprove(r)} sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 700 }}>Approve</Button>}
                      {canApprove && r.status === 'pending' && <Button size="small" color="error" startIcon={<IconX size={15} />} onClick={() => setRejecting(r)} sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 700 }}>Reject</Button>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          <TablePagination component="div" count={total} page={page} rowsPerPage={pageSize} rowsPerPageOptions={[10, 25, 50, 100]} onPageChange={(_, p) => setPage(p)} onRowsPerPageChange={(e) => { setPageSize(Number(e.target.value)); setPage(0); }} />
        </Paper>
      </Box>

      <Dialog open={Boolean(approving)} onClose={() => !saving && setApproving(null)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle fontWeight={700}>Approve fleet cost</DialogTitle>
        <DialogContent>
          {approving && (
            <Stack direction="row" flexWrap="wrap" gap={1} sx={{ mb: 2 }}>
              <PlateBadge vehicle={approving.vehicle} size="sm" />
              <Chip size="small" variant="outlined" label={approving.description} />
              {approving.vat > 0 && <Chip size="small" variant="outlined" label={`Includes VAT ${fmtMoney(approving.vat)} (recoverable, posted to Input VAT)`} />}
            </Stack>
          )}
          <Stack spacing={2}>
            {dialogError && <Alert severity="error" onClose={() => setDialogError('')}>{dialogError}</Alert>}
            {expenseAccounts.length > 0 && (
              <CascadingAccountSelect accounts={expenseAccounts} value={form.expenseAccountId} onChange={(id) => { setForm((f) => ({ ...f, expenseAccountId: id })); if (id) setDialogError(''); }} parentLabel="Expense account" childLabel="Expense sub-account" helperText="Pre-filled from the type of cost. Change it if needed." />
            )}
            <TextField label={`Amount (${baseCurrency()})`} size="small" value={form.amount || ''} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} fullWidth />
            <TextField label="Expense date" type="date" size="small" value={form.expenseDate || ''} onChange={(e) => setForm((f) => ({ ...f, expenseDate: e.target.value }))} InputLabelProps={{ shrink: true }} fullWidth />
            <PayeeSelect value={form.paidTo || ''} onChange={(v) => setForm((f) => ({ ...f, paidTo: v }))} label="Paid to" preferVendors helperText="Optional. Pick a vendor, an employee, or type any other name." />
            <FormControlLabel control={<Checkbox checked={!!form.paidNow} onChange={(e) => setForm((f) => ({ ...f, paidNow: e.target.checked }))} />} label={<Typography variant="body2"><strong>Paid at the time</strong> — pay it now from a bank or cash account</Typography>} />
            {form.paidNow ? (
              <PaymentRecordingFields
                paymentMethod={form.paymentMethod} onPaymentMethodChange={(v) => setForm((f) => ({ ...f, paymentMethod: v }))}
                paymentAccountId={form.paymentAccountId} onPaymentAccountChange={(v) => setForm((f) => ({ ...f, paymentAccountId: v }))}
                accounts={allAccounts} autoPickAccount={false} allowAddMethod={false} payAmount={num(form.amount)} negativeConfirmed={negativeOk} onNegativeConfirmedChange={setNegativeOk}
              />
            ) : (
              <Alert severity="info" sx={{ borderRadius: 2 }}>Not paid yet: this is accrued to <strong>2200 Accrued Expenses</strong> until the supplier's bill is recorded in Vendor Bills.</Alert>
            )}
            <TextField label="Notes" size="small" value={form.notes || ''} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} multiline minRows={2} fullWidth placeholder="Leave empty to use the vehicle and details." />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setApproving(null)} disabled={saving}>Cancel</Button>
          <Button variant="contained" onClick={approve} disabled={saving}>{saving ? <CircularProgress size={20} /> : form.paidNow ? 'Approve & pay' : 'Approve & accrue'}</Button>
        </DialogActions>
      </Dialog>
      <ReasonDialog open={Boolean(rejecting)} title="Reject this cost" text={rejecting?.description} confirmLabel="Reject" onClose={() => setRejecting(null)} onConfirm={reject} />
    </PageContainer>
  );
};

export default FleetCostsApproval;
