import React, { useEffect, useState } from 'react';
import {
  Alert, Box, Checkbox, CircularProgress, InputAdornment, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography,
} from '@mui/material';
import { IconSearch } from '@tabler/icons-react';
import apiService from '../../../services/api';
import { GradeChip } from '../assets/assetShared';

/**
 * Registered assets that can be sold: in stock and graded A, B or C (Grade D is not for sale). Each asset is one unit,
 * sold at its own price. `selected` is { [assetId]: { asset, price } }.
 */
const AssetPicker = ({ selected, onChange, excludeOutboundId, existingIds = [] }) => {
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let on = true;
    const t = setTimeout(async () => {
      try {
        setLoading(true);
        const res = await apiService.get('/assets/eligible-for-sale', { search: search || undefined, excludeOutboundId });
        if (on) { setRows(Array.isArray(res.data) ? res.data : []); setError(''); }
      } catch (e) { if (on) setError(e.message); } finally { if (on) setLoading(false); }
    }, 250);
    return () => { on = false; clearTimeout(t); };
  }, [search, excludeOutboundId]);

  const list = rows.filter((a) => !existingIds.includes(a.id));
  const toggle = (a) => {
    const next = { ...selected };
    if (next[a.id]) delete next[a.id]; else next[a.id] = { asset: a, price: '' };
    onChange(next);
  };
  const setPrice = (a, price) => onChange({ ...selected, [a.id]: { asset: a, price } });
  const head = { fontWeight: 700, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: 0.4, color: 'text.secondary', whiteSpace: 'nowrap' };

  return (
    <Box sx={{ mt: 2.5 }}>
      <Typography variant="subtitle2" fontWeight={800}>Registered assets</Typography>
      <Typography variant="caption" color="text.secondary" display="block" mb={1}>Electronic items are sold as assets, one unit at a time. Grade D items are not offered.</Typography>
      <TextField
        size="small" fullWidth placeholder="Search asset number, serial, make, model or location" value={search} onChange={(e) => setSearch(e.target.value)} sx={{ mb: 1.5 }}
        InputProps={{ startAdornment: <InputAdornment position="start"><IconSearch size={16} /></InputAdornment> }}
      />
      {error && <Alert severity="error" sx={{ mb: 1.5 }}>{error}</Alert>}
      <TableContainer sx={{ maxHeight: 320, border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
        <Table size="small" stickyHeader>
          <TableHead>
            <TableRow>
              <TableCell padding="checkbox" />
              {['Asset', 'Item', 'Serial', 'Grade', 'Location', 'From', 'Price (AED)'].map((h) => <TableCell key={h} sx={head}>{h}</TableCell>)}
            </TableRow>
          </TableHead>
          <TableBody>
            {loading ? (
              <TableRow><TableCell colSpan={8} align="center" sx={{ py: 4 }}><CircularProgress size={22} /></TableCell></TableRow>
            ) : list.length === 0 ? (
              <TableRow><TableCell colSpan={8} align="center" sx={{ py: 4, color: 'text.secondary' }}>No assets available for sale</TableCell></TableRow>
            ) : list.map((a) => {
              const sel = selected[a.id];
              return (
                <TableRow key={a.id} hover selected={Boolean(sel)}>
                  <TableCell padding="checkbox"><Checkbox checked={Boolean(sel)} onChange={() => toggle(a)} inputProps={{ 'aria-label': `Select ${a.asset_code}` }} /></TableCell>
                  <TableCell><Typography variant="body2" fontWeight={700} sx={{ fontFamily: 'monospace' }}>{a.asset_code}</Typography></TableCell>
                  <TableCell>{[a.item_name, a.make, a.model].filter(Boolean).join(' ')}</TableCell>
                  <TableCell>{a.serial_number || '—'}</TableCell>
                  <TableCell><GradeChip grade={a.condition_grade} /></TableCell>
                  <TableCell>{a.location || '—'}</TableCell>
                  <TableCell>
                    <Typography variant="body2" noWrap sx={{ maxWidth: 150 }}>{a.batch?.customer_name || '—'}</Typography>
                    <Typography variant="caption" color="text.secondary">{a.batch?.batch_code || ''}</Typography>
                  </TableCell>
                  <TableCell sx={{ width: 130 }}>
                    {sel ? <TextField size="small" type="number" value={sel.price} onChange={(e) => setPrice(a, e.target.value)} error={!(Number(sel.price) > 0)} inputProps={{ min: 0, step: 'any', 'aria-label': `Price of ${a.asset_code}` }} /> : '—'}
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

export default AssetPicker;
