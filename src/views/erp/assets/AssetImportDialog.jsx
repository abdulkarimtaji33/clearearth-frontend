import React, { useRef, useState } from 'react';
import { Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import { IconDownload, IconFileSpreadsheet } from '@tabler/icons-react';
import apiService from '../../../services/api';

/** Record many assets of one batch from an Excel sheet: template, check the file, then import. */
const AssetImportDialog = ({ open, batchId, onClose, onDone }) => {
  const fileRef = useRef(null);
  const [file, setFile] = useState(null);
  const [report, setReport] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [doneMsg, setDoneMsg] = useState('');

  const reset = () => { setFile(null); setReport(null); setError(''); setDoneMsg(''); if (fileRef.current) fileRef.current.value = ''; };
  const close = () => { reset(); onClose(); };

  const downloadTemplate = async (sample = false) => {
    try {
      setError('');
      const token = apiService.getAuthToken();
      const res = await fetch(`${apiService.baseURL}/assets/import-template${sample ? '?sample=1' : ''}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
      if (!res.ok) throw new Error('Could not download the template');
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = sample ? 'asset-import-sample.xlsx' : 'asset-import-template.xlsx';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(a.href);
    } catch (e) {
      setError(e.message || 'Could not download the template');
    }
  };

  const send = async (dryRun) => {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiService.post(`/assets/batch/${batchId}/import?dryRun=${dryRun ? 1 : 0}`, fd);
      if (dryRun) setReport(res.data);
      else {
        setDoneMsg(res.message || `${res.data?.created || 0} assets recorded`);
        setReport(null);
        onDone && onDone();
      }
    } catch (e) {
      setError(e.message || 'Import failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onClose={busy ? undefined : close} maxWidth="md" fullWidth>
      <DialogTitle sx={{ fontWeight: 800 }}>Import assets from Excel</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          <Typography variant="body2" color="text.secondary">
            1. Download the blank template (or the sample file to see the format) and fill one row per unit. Serial number and Grade (A to D) are required; every other column is optional. Any extra column, such as CPU, RAM, IMEI or Ports, is saved as a detail of that unit, and a unit can leave the columns that do not apply empty. Different products can be in the same file.
            2. Choose the file and check it. 3. Import when no row has an error.
          </Typography>
          <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap>
            <Button variant="outlined" startIcon={<IconDownload size={18} />} onClick={() => downloadTemplate(false)}>Download blank template</Button>
            <Button variant="outlined" color="secondary" startIcon={<IconDownload size={18} />} onClick={() => downloadTemplate(true)}>Download sample file (shows the format)</Button>
          </Stack>
          <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap">
            <Button component="label" variant="outlined" startIcon={<IconFileSpreadsheet size={18} />} disabled={busy}>
              {file ? 'Change file' : 'Choose Excel file'}
              <input ref={fileRef} hidden type="file" accept=".xlsx,.xls" onChange={(e) => { setFile(e.target.files?.[0] || null); setReport(null); setDoneMsg(''); setError(''); }} />
            </Button>
            {file && <Typography variant="body2">{file.name}</Typography>}
            {file && <Button variant="contained" disabled={busy} onClick={() => send(true)}>Check file</Button>}
            {busy && <CircularProgress size={22} />}
          </Stack>
          {error && <Alert severity="error">{error}</Alert>}
          {doneMsg && <Alert severity="success">{doneMsg}</Alert>}
          {report && (
            <>
              <Alert severity={report.invalid ? 'warning' : 'success'}>
                {report.total} rows: {report.valid} ready, {report.invalid} with errors. {report.room} unit(s) can still be recorded for this batch.
                {report.invalid ? ' Fix the rows below in your file and check it again.' : ''}
              </Alert>
              <Box sx={{ maxHeight: 320, overflow: 'auto', border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
                <Table size="small" stickyHeader>
                  <TableHead>
                    <TableRow>{['Row', 'Serial', 'Grade', 'Make / model', 'Result'].map((h) => <TableCell key={h} sx={{ fontWeight: 700 }}>{h}</TableCell>)}</TableRow>
                  </TableHead>
                  <TableBody>
                    {report.rows.map((r) => (
                      <TableRow key={r.row}>
                        <TableCell>{r.row}</TableCell>
                        <TableCell sx={{ fontFamily: 'monospace' }}>{r.serialNumber || '—'}</TableCell>
                        <TableCell>{r.conditionGrade || '—'}</TableCell>
                        <TableCell>{[r.make, r.model].filter(Boolean).join(' ') || '—'}</TableCell>
                        <TableCell>{r.ok ? <Chip size="small" color="success" label="OK" /> : <Typography variant="caption" color="error.main">{r.errors.join('; ')}</Typography>}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Box>
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={close} disabled={busy}>{doneMsg ? 'Close' : 'Cancel'}</Button>
        {report && !report.invalid && report.valid > 0 && (
          <Button variant="contained" disabled={busy} onClick={() => send(false)}>Import {report.valid} assets</Button>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default AssetImportDialog;
