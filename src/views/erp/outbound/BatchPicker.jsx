import React, { useEffect, useState } from 'react';
import {
  Box, Typography, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Checkbox,
  Chip, CircularProgress, Alert, InputAdornment,
} from '@mui/material';
import { IconSearch } from '@tabler/icons-react';
import apiService from '../../../services/api';

/**
 * Picks material from the warehouse: item batches and split groups that still have something to send out.
 * `selected` is { [batchId]: { batch, quantity } }.
 */
const BatchPicker = ({ selected, onChange, excludeOutboundId, saleType = false }) => {
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let on = true;
    const t = setTimeout(async () => {
      try {
        setLoading(true);
        const res = await apiService.getOutboundBatches({ search: search || undefined, excludeOutboundId });
        if (on) { setRows(Array.isArray(res.data) ? res.data : []); setError(''); }
      } catch (e) { if (on) setError(e.message); } finally { if (on) setLoading(false); }
    }, 250);
    return () => { on = false; clearTimeout(t); };
  }, [search, excludeOutboundId]);

  const toggle = (b) => {
    const next = { ...selected };
    if (next[b.id]) delete next[b.id]; else next[b.id] = { batch: b, quantity: String(b.available) };
    onChange(next);
  };
  const setQty = (b, quantity) => onChange({ ...selected, [b.id]: { batch: b, quantity } });

  const head = { fontWeight: 700, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: 0.4, color: 'text.secondary', whiteSpace: 'nowrap' };

  return (
    <Box>
      <TextField
        size="small" fullWidth placeholder="Search batch code, item, category, client, GRN or location" value={search}
        onChange={(e) => setSearch(e.target.value)} sx={{ mb: 1.5 }}
        InputProps={{ startAdornment: <InputAdornment position="start"><IconSearch size={16} /></InputAdornment> }}
      />
      {error && <Alert severity="error" sx={{ mb: 1.5 }}>{error}</Alert>}
      <TableContainer sx={{ maxHeight: 380, border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
        <Table size="small" stickyHeader>
          <TableHead>
            <TableRow>
              <TableCell padding="checkbox" />
              {['Batch', 'Item', 'Category / status', 'Location', 'From', 'Available', 'Send'].map((h) => <TableCell key={h} sx={head}>{h}</TableCell>)}
            </TableRow>
          </TableHead>
          <TableBody>
            {loading ? (
              <TableRow><TableCell colSpan={8} align="center" sx={{ py: 5 }}><CircularProgress size={24} /></TableCell></TableRow>
            ) : rows.length === 0 ? (
              <TableRow><TableCell colSpan={8} align="center" sx={{ py: 5 }}>
                <Typography color="text.secondary" fontWeight={600}>No material available to send out</Typography>
                <Typography variant="caption" color="text.disabled">Material appears here once its GRN is approved.</Typography>
              </TableCell></TableRow>
            ) : rows.map((b) => {
              const sel = selected[b.id];
              const asAssets = saleType && b.sell_as_assets;
              const blocked = Boolean(b.blocked_reason) || asAssets;
              return (
                <TableRow key={b.id} hover selected={Boolean(sel)} sx={{ opacity: blocked ? 0.55 : 1 }}>
                  <TableCell padding="checkbox"><Checkbox checked={Boolean(sel)} disabled={blocked} onChange={() => toggle(b)} inputProps={{ 'aria-label': `Select ${b.batch_code}` }} /></TableCell>
                  <TableCell><Typography variant="body2" fontWeight={700} sx={{ fontFamily: 'monospace' }}>{b.batch_code}</Typography></TableCell>
                  <TableCell>{b.item_name}</TableCell>
                  <TableCell>
                    <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                      {b.category && <Chip size="small" color="primary" variant="outlined" label={b.category} />}
                      <Chip size="small" label={b.status_label} />
                      {blocked && <Chip size="small" color="error" label={asAssets ? 'Sold as registered assets' : b.blocked_reason} />}
                    </Stack>
                  </TableCell>
                  <TableCell>{b.location || '—'}</TableCell>
                  <TableCell>
                    <Typography variant="body2" noWrap sx={{ maxWidth: 160 }}>{b.customer_name || '—'}</Typography>
                    <Typography variant="caption" color="text.secondary">{b.grn_number || ''}</Typography>
                  </TableCell>
                  <TableCell><Typography variant="body2" fontWeight={700} noWrap>{b.available} {b.unit_of_measure}</Typography></TableCell>
                  <TableCell sx={{ width: 120 }}>
                    {sel ? (
                      <TextField
                        size="small" type="number" value={sel.quantity} onChange={(e) => setQty(b, e.target.value)}
                        error={!(Number(sel.quantity) > 0) || Number(sel.quantity) > b.available}
                        inputProps={{ min: 0, max: b.available, step: 'any', 'aria-label': `Quantity of ${b.batch_code}` }}
                      />
                    ) : '—'}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
};

export default BatchPicker;
