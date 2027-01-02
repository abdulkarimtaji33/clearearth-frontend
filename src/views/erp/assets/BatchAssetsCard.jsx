import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Box, Button, LinearProgress, Paper, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import { IconDeviceLaptop, IconFileSpreadsheet, IconPlus } from '@tabler/icons-react';
import AssetImportDialog from './AssetImportDialog';
import { useNavigate } from 'react-router';
import apiService from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import AssetForm from './AssetForm';
import { GradeChip, StatusChip } from './assetShared';

// Import many units of the batch from an Excel sheet. Set to false to hide the button.
const SHOW_EXCEL_IMPORT = true;

/** "Assets from this batch" on the material tracking batch page: progress, the recorded units and "Record asset". */
const BatchAssetsCard = ({ batchId, version }) => {
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const canRead = hasPermission('assets.read');
  const canCreate = hasPermission('assets.create');
  const [data, setData] = useState(null);
  const [open, setOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!canRead) return;
    try {
      setError('');
      const res = await apiService.get(`/assets/batch/${batchId}`);
      setData(res.data);
    } catch (e) {
      setError(e.message || 'Could not load the assets of this batch');
    }
  }, [batchId, canRead]);

  // `version` changes when the batch above is split or actioned, which changes how many units can still be recorded.
  useEffect(() => { load(); }, [load, version]);
  useEffect(() => { setData(null); setOpen(false); }, [batchId]);

  if (!canRead) return null;
  if (error) return <Alert severity="error" sx={{ mb: 2.5, borderRadius: 2 }}>{error}</Alert>;
  if (!data) return null;

  const percent = data.quantity ? Math.min(100, (data.recorded / data.quantity) * 100) : 0;

  return (
    <Paper variant="outlined" sx={{ borderRadius: 3, mb: 2.5, overflow: 'hidden', borderColor: 'primary.main' }}>
      <Box sx={{ p: 2.5 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1.5}>
          <Box>
            <Typography variant="subtitle1" fontWeight={800} display="flex" alignItems="center" gap={1}>
              <IconDeviceLaptop size={20} /> Assets from this batch
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {data.recorded.toLocaleString()} of {data.quantity.toLocaleString()} {data.unit || ''} recorded individually
            </Typography>
          </Box>
          {canCreate && (
            <Stack direction="row" spacing={1}>
              {SHOW_EXCEL_IMPORT && (
                <Button variant="outlined" size="large" startIcon={<IconFileSpreadsheet size={18} />} disabled={!data.canRecord} onClick={() => setImportOpen(true)} sx={{ borderRadius: 2 }}>
                Import from Excel
              </Button>
              )}
              <Button variant="contained" size="large" startIcon={<IconPlus size={18} />} disabled={!data.canRecord} onClick={() => setOpen(true)} sx={{ borderRadius: 2 }}>
                Record asset
              </Button>
            </Stack>
          )}
        </Stack>
        <LinearProgress variant="determinate" value={percent} sx={{ mt: 1.5, height: 8, borderRadius: 4 }} />
        {canCreate && !data.canRecord && <Typography variant="caption" color="text.secondary" display="block" mt={1}>{data.reason}</Typography>}
      </Box>
      {data.assets.length > 0 && (
        <Box sx={{ maxHeight: 340, overflow: 'auto', borderTop: '1px solid', borderColor: 'divider' }}>
          <Table size="small" stickyHeader>
            <TableHead>
              <TableRow>{['Asset', 'Serial', 'Grade', 'Status'].map((h) => <TableCell key={h} sx={{ fontWeight: 700, fontSize: '0.7rem', textTransform: 'uppercase', color: 'text.secondary' }}>{h}</TableCell>)}</TableRow>
            </TableHead>
            <TableBody>
              {data.assets.map((a) => (
                <TableRow key={a.id} hover sx={{ cursor: 'pointer' }} onClick={() => navigate(`/erp/assets/${a.id}`)}>
                  <TableCell>
                    <Typography variant="body2" fontWeight={800} sx={{ fontFamily: 'monospace' }}>{a.asset_code}</Typography>
                    <Typography variant="caption" color="text.secondary">{[a.make, a.model].filter(Boolean).join(' ') || a.item_name}</Typography>
                  </TableCell>
                  <TableCell sx={{ fontFamily: 'monospace' }}>{a.serial_number || '—'}</TableCell>
                  <TableCell><GradeChip grade={a.condition_grade} /></TableCell>
                  <TableCell><StatusChip status={a.status} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      )}
      <AssetImportDialog open={importOpen} batchId={batchId} onClose={() => setImportOpen(false)} onDone={load} />
      <AssetForm open={open} batchId={batchId} batch={data} onClose={() => setOpen(false)} onSaved={load} />
    </Paper>
  );
};

export default BatchAssetsCard;
