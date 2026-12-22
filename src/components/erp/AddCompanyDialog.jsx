import React, { useEffect, useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Grid, MenuItem, TextField, Typography } from '@mui/material';
import CountryCityFields from './CountryCityFields';
import apiService from '../../services/api';
import { validatePhone, sanitizePhoneInput, PHONE_MAX_DIGITS } from '../../utils/phone';

const EMPTY = { companyName: '', type: 'organization', email: '', phone: '', country: 'UAE', city: '', address: '', industryType: '', vatNumber: '' };
const field = { '& .MuiOutlinedInput-root': { borderRadius: 2 } };

/**
 * "Add New Company" popup: the same form as on the lead screen. Creates the company and hands it back through
 * onCreated so the caller can select it.
 */
const AddCompanyDialog = ({ open, onClose, onCreated, subtitle = 'Create a company and select it' }) => {
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [industryTypes, setIndustryTypes] = useState([]);

  useEffect(() => {
    if (!open || industryTypes.length) return;
    apiService.getAllDropdowns().then((r) => { if (r?.success) setIndustryTypes(r.data.industry_types || []); }).catch(() => {});
  }, [open, industryTypes.length]);

  const set = (k) => (e) => setValues((v) => ({ ...v, [k]: e.target.value }));
  const close = () => { setErrors({}); onClose(); };

  const create = async () => {
    const e = {};
    if (!values.companyName) e.companyName = 'Required';
    const phoneError = validatePhone(values.phone, { required: true, label: 'Phone number' });
    if (phoneError) e.phone = phoneError;
    if (!values.country) e.country = 'Required';
    if (!values.city) e.city = 'Required';
    if (!values.address) e.address = 'Required';
    if (values.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) e.email = 'Invalid email';
    setErrors(e);
    if (Object.keys(e).length) return;
    try {
      setSaving(true);
      const res = await apiService.createCompany({
        companyName: values.companyName, type: values.type || 'organization', email: values.email || undefined, phone: values.phone || undefined,
        country: values.country, city: values.city, address: values.address, industryType: values.industryType, vatNumber: values.vatNumber || undefined,
      });
      onCreated(res.data);
      setValues(EMPTY); setErrors({});
    } catch (err) {
      setErrors({ submit: err.message || 'Failed to create company' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={close} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
      <DialogTitle sx={{ pb: 2, pt: 4, px: 4 }}>
        <Typography variant="h4" fontWeight={700}>Add New Company</Typography>
        <Typography variant="body2" color="text.secondary" mt={1}>{subtitle}</Typography>
      </DialogTitle>
      <DialogContent sx={{ pt: 5, px: 4 }}>
        {errors.submit && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>{errors.submit}</Alert>}
        <Grid container spacing={3}>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField fullWidth label="Company Name" value={values.companyName} onChange={set('companyName')} error={Boolean(errors.companyName)} helperText={errors.companyName} required sx={field} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField fullWidth select label="Type" value={values.type || 'organization'} onChange={set('type')} sx={field}>
              <MenuItem value="individual">Individual</MenuItem>
              <MenuItem value="organization">Organization</MenuItem>
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField fullWidth label="Phone" required value={values.phone} onChange={(e) => setValues((v) => ({ ...v, phone: sanitizePhoneInput(e.target.value) }))}
              inputProps={{ inputMode: 'tel', maxLength: PHONE_MAX_DIGITS + 1 }} error={Boolean(errors.phone)} helperText={errors.phone} sx={field} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField fullWidth label="Email" type="email" value={values.email} onChange={set('email')} error={Boolean(errors.email)} helperText={errors.email} sx={field} />
          </Grid>
          <CountryCityFields country={values.country} city={values.city} onChange={(f, v) => setValues((prev) => ({ ...prev, [f]: v }))} countryError={errors.country} cityError={errors.city} />
          <Grid size={12}>
            <TextField fullWidth label="Address" required value={values.address} onChange={set('address')} error={Boolean(errors.address)} helperText={errors.address} sx={field} />
          </Grid>
          <Grid size={12}>
            <TextField fullWidth select label="Industry Type" value={values.industryType} onChange={set('industryType')} sx={field} SelectProps={{ MenuProps: { PaperProps: { style: { maxHeight: 300 } } } }}>
              <MenuItem value="">None</MenuItem>
              {industryTypes.map((t) => <MenuItem key={t.id} value={t.value}>{t.display_name}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid size={12}>
            <TextField fullWidth label="VAT/TRN Number" placeholder="Optional" value={values.vatNumber} onChange={set('vatNumber')} sx={field} />
          </Grid>
        </Grid>
      </DialogContent>
      <DialogActions sx={{ px: 4, pb: 4, pt: 3 }}>
        <Button onClick={close} sx={{ minWidth: 120, borderRadius: 2 }}>Cancel</Button>
        <Button variant="contained" disabled={saving} onClick={create} sx={{ minWidth: 150, borderRadius: 2 }}>{saving ? 'Creating...' : 'Create & Select'}</Button>
      </DialogActions>
    </Dialog>
  );
};

export default AddCompanyDialog;
