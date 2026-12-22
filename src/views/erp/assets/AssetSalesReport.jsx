import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert, Box, Button, Chip, CircularProgress, InputAdornment, Link, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead,
  TablePagination, TableRow, TextField, Typography,
} from '@mui/material';
import { IconDownload, IconSearch } from '@tabler/icons-react';
import { useNavigate } from 'react-router';
import apiService from '../../../services/api';
import FilterSelect from '../../../components/erp/FilterSelect';
import { GRADES, GradeChip } from './assetShared';

const money = (v, cur) => (v == null ? '—' : `${cur || 'AED'} ${Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
const day = (v) => (v ? new Date(v).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');

/** Sold assets: date, sales person, pickup name, item, condition, buyer, gatepass, price and who prepared it. */
const AssetSalesReport = () => {
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [totals, setTotals] = useState([]);
  const [showMoney, setShowMoney] = useState(true);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [grade, setGrade] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => { const t = setTimeout(() => { setQuery(search.trim()); setPage(0); }, 300); return () => clearTimeout(t); }, [search]);

  const filters = useCallback(() => {
    const p = {};
    if (query) p.search = query;
    if (from) p.from = from;
    if (to) p.to = to;
    if (grade) p.grade = grade;
    return p;
  }, [query, from, to, grade]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setError('');
      const res = await apiService.get('/assets/sales', { ...filters(), page: page + 1, pageSize });
      setRows(res.data || []);
      setTotal(res.pagination?.totalItems || 0);
      setTotals(res.pagination?.summary?.totals || []);
      setShowMoney(res.pagination?.summary?.showMoney !== false);
    } catch (e) {
      setError(e.message || 'Could not load the sales report');
    } finally {
      setLoading(false);
    }
  }, [filters, page, pageSize]);

  useEffect(() => { load(); }, [load]);

  const exportCsv = async () => {
    try {
      const qs = new URLSearchParams(filters()).toString();
      const r = await fetch(`${apiService.baseURL}/assets/sales/export${qs ? `?${qs}` : ''}`, { headers: { Authorization: `Bearer ${apiService.getAuthToken()}` } });
      if (!r.ok) throw new Error('Export failed');
      const url = URL.createObjectURL(await r.blob());
      const a = document.createElement('a');
      a.href = url; a.download = 'asset-sales-report.csv'; a.click();
      URL.revokeObjectURL(url);
    } catch (e) { setError(e.message || 'Export failed'); }
  };

  const head = ['Date', 'Sales person', 'Pickup name', 'Item name', 'Condition', 'Buyer name', 'Gatepass', ...(showMoney ? ['Price'] : []), 'Prepared by'];
  const reset = (fn) => (v) => { fn(v?.target ? v.target.value : v); setPage(0); };

  return (
    <Box>
      {showMoney && totals.length > 0 && (
        <Stack direction="row" spacing={1.5} mb={2} flexWrap="wrap" useFlexGap>
          {totals.map((t) => (
            <Paper key={t.currency} variant="outlined" sx={{ px: 2, py: 1.25, borderRadius: 3 }}>
              <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ textTransform: 'uppercase', letterSpacing: 0.4 }}>Sales value ({t.currency})</Typography>
              <Typography variant="h5" fontWeight={800}>{money(t.value, t.currency)}</Typography>
              <Typography variant="caption" color="text.secondary">{t.units} assets sold</Typography>
            </Paper>
          ))}
        </Stack>
      )}
      {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>{error}</Alert>}
      <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden' }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} sx={{ p: 2 }} alignItems={{ md: 'center' }}>
          <TextField
            size="small" sx={{ flex: 1, minWidth: 220 }} value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Search asset, serial, buyer, pickup name or gatepass"
            InputProps={{ startAdornment: <InputAdornment position="start"><IconSearch size={18} /></InputAdornment> }}
          />
          <TextField size="small" type="date" label="From" value={from} onChange={reset(setFrom)} InputLabelProps={{ shrink: true }} />
          <TextField size="small" type="date" label="To" value={to} onChange={reset(setTo)} InputLabelProps={{ shrink: true }} />
          <FilterSelect label="Condition" width={150} value={grade} onChange={reset(setGrade)} options={GRADES.filter((g) => g.value !== 'D').map((g) => ({ value: g.value, label: `Grade ${g.value}` }))} />
          <Button variant="outlined" startIcon={<IconDownload size={18} />} onClick={exportCsv} sx={{ borderRadius: 2, whiteSpace: 'nowrap' }}>Export CSV</Button>
        </Stack>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                {head.map((h) => <TableCell key={h} align={h === 'Price' ? 'right' : 'left'} sx={{ fontWeight: 700, color: 'text.secondary', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: 0.4 }}>{h}</TableCell>)}
              </TableRow>
            </TableHead>
            <TableBody>
              {loading && <TableRow><TableCell colSpan={head.length} align="center" sx={{ py: 6 }}><CircularProgress size={26} /></TableCell></TableRow>}
              {!loading && rows.length === 0 && <TableRow><TableCell colSpan={head.length} align="center" sx={{ py: 6, color: 'text.secondary' }}>No assets sold in this selection.</TableCell></TableRow>}
              {!loading && rows.map((r) => (
                <TableRow key={r.id} hover>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{day(r.date)}</TableCell>
                  <TableCell>{r.salesPerson || '—'}</TableCell>
                  <TableCell sx={{ maxWidth: 200 }}>{r.pickupName || '—'}</TableCell>
                  <TableCell>
                    <Link component="button" underline="hover" onClick={() => navigate(`/erp/assets/${r.id}`)} sx={{ fontWeight: 700, textAlign: 'left' }}>{[r.itemName, r.make, r.model].filter(Boolean).join(' ')}</Link>
                    <Typography variant="caption" color="text.secondary" display="block" sx={{ fontFamily: 'monospace' }}>{r.assetCode}{r.serialNumber ? ` · SN ${r.serialNumber}` : ''}</Typography>
                  </TableCell>
                  <TableCell><GradeChip grade={r.condition} /></TableCell>
                  <TableCell sx={{ maxWidth: 200 }}>{r.buyerName || '—'}</TableCell>
                  <TableCell>
                    {r.gatepass ? <Link component="button" underline="hover" onClick={() => navigate(`/erp/outbound/view/${r.outboundId}`)} sx={{ fontWeight: 700 }}>{r.gatepass}</Link> : <Chip size="small" label="Direct sale" variant="outlined" />}
                  </TableCell>
                  {showMoney && <TableCell align="right" sx={{ fontWeight: 800, whiteSpace: 'nowrap' }}>{money(r.price, r.currency)}</TableCell>}
                  <TableCell>{r.preparedBy || '—'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        <TablePagination
          component="div" count={total} page={page} rowsPerPage={pageSize} rowsPerPageOptions={[10, 25, 50, 100]}
          onPageChange={(_, p) => setPage(p)} onRowsPerPageChange={(e) => { setPageSize(Number(e.target.value)); setPage(0); }}
        />
      </Paper>
    </Box>
  );
};

export default AssetSalesReport;
