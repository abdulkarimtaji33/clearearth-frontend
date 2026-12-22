import React, { useEffect, useState } from 'react';
import { Alert, Autocomplete, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Grid, InputAdornment, TextField, Typography } from '@mui/material';
import apiService from '../../../services/api';
import AddCompanyDialog from '../../../components/erp/AddCompanyDialog';

const today = () => new Date().toISOString().slice(0, 10);

/** "Mark as sold": the sale price and the buyer are recorded on the asset and show in the asset sales report. */
const SellAssetDialog = ({ open, asset, onClose, onSold }) => {
  const [companies, setCompanies] = useState([]);
  const [buyer, setBuyer] = useState(null);
  const [price, setPrice] = useState('');
  const [date, setDate] = useState(today());
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [addOpen, setAddOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    setBuyer(null); setPrice(''); setDate(today()); setNote(''); setError('');
    apiService.getCompanies({ pageSize: 1000 })
      .then((r) => setCompanies(Array.isArray(r?.data) ? r.data : r?.data?.items || []))
      .catch(() => {});
  }, [open]);

  const save = async () => {
    setError('');
    if (!buyer) { setError('Select the buyer'); return; }
    if (!(Number(price) > 0)) { setError('Enter the sale price'); return; }
    try {
      setSaving(true);
      const res = await apiService.post(`/assets/${asset.id}/status`, { status: 'sold', price: Number(price), buyerCompanyId: buyer.id, soldAt: date, note, currency: 'AED' });
      onSold(res.data);
    } catch (e) {
      setError(e.message || 'Could not record the sale');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Dialog open={open} onClose={saving ? undefined : onClose} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle>
          <Typography variant="h5" fontWeight={800}>Sell {asset?.asset_code}</Typography>
          <Typography variant="body2" color="text.secondary">{[asset?.item_name, asset?.make, asset?.model].filter(Boolean).join(' · ')}</Typography>
        </DialogTitle>
        <DialogContent>
          {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>{error}</Alert>}
          <Grid container spacing={2} sx={{ pt: 1 }}>
            <Grid size={12}>
              <Box sx={{ position: 'relative' }}>
                <Autocomplete
                  fullWidth options={companies} value={buyer} onChange={(_, v) => setBuyer(v)}
                  getOptionLabel={(o) => o?.company_name || o?.companyName || ''} isOptionEqualToValue={(a, b) => a.id === b.id}
                  renderInput={(p) => <TextField {...p} label="Buyer" required placeholder="Select or search a client" />}
                />
                <Box sx={{ position: 'absolute', top: -8, right: 12, bgcolor: 'background.paper', px: 1, zIndex: 1 }}>
                  <Button size="small" onClick={() => setAddOpen(true)} sx={{ textTransform: 'none', fontSize: '0.75rem', fontWeight: 500, minWidth: 'auto', px: 0.5, py: 0, '&:hover': { backgroundColor: 'transparent', textDecoration: 'underline' } }}>+ Add New</Button>
                </Box>
              </Box>
            </Grid>
            <Grid size={{ xs: 12, sm: 7 }}>
              <TextField fullWidth required type="number" label="Sale price" value={price} onChange={(e) => setPrice(e.target.value)} inputProps={{ min: 0, step: '0.01' }}
                InputProps={{ startAdornment: <InputAdornment position="start">AED</InputAdornment> }} />
            </Grid>
            <Grid size={{ xs: 12, sm: 5 }}>
              <TextField fullWidth type="date" label="Sale date" value={date} onChange={(e) => setDate(e.target.value)} InputLabelProps={{ shrink: true }} inputProps={{ max: today() }} />
            </Grid>
            <Grid size={12}><TextField fullWidth multiline rows={2} label="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} /></Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={onClose} disabled={saving}>Cancel</Button>
          <Button variant="contained" onClick={save} disabled={saving} sx={{ borderRadius: 2, minWidth: 130 }}>{saving ? 'Saving...' : 'Record sale'}</Button>
        </DialogActions>
      </Dialog>
      <AddCompanyDialog open={addOpen} onClose={() => setAddOpen(false)} subtitle="Create a client and select it as the buyer" onCreated={(c) => { setCompanies((prev) => [...prev, c]); setBuyer(c); setAddOpen(false); }} />
    </>
  );
};

export default SellAssetDialog;
