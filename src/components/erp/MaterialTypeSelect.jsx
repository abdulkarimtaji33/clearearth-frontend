import React, { useState } from 'react';
import { Box, TextField, MenuItem, Button, Dialog, DialogTitle, DialogContent, DialogActions, Typography, Alert } from '@mui/material';
import apiService from '../../services/api';
import { useAuth } from '../../context/AuthContext';

/**
 * Material type dropdown with "+ Add New". New types are shared: every material type list (GRN, deals, roles, filters)
 * picks them up. `value` is the type id as a string.
 */
const MaterialTypeSelect = ({ value = '', onChange, materialTypes = [], onTypesChange, label = 'Material type', size = 'small', sx, disabled = false }) => {
  const { hasPermission } = useAuth();
  const canAdd = hasPermission('settings.manage') || hasPermission('grn.create') || hasPermission('grn.update');
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const create = async () => {
    const trimmed = name.trim();
    if (!trimmed) { setError('Enter the material type name'); return; }
    try {
      setSaving(true);
      setError('');
      const res = await apiService.post('/material-types', { displayName: trimmed });
      const created = res?.data;
      if (created?.id) {
        onTypesChange?.([...materialTypes, created]);
        onChange?.(String(created.id));
        setName('');
        setOpen(false);
      }
    } catch (e) {
      setError(e.message || 'Could not add the material type');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Box position="relative" sx={sx}>
        <TextField
          select fullWidth size={size} label={label} value={value} disabled={disabled}
          onChange={(e) => onChange?.(e.target.value)}
          SelectProps={{ MenuProps: { PaperProps: { style: { maxHeight: 320 } } } }}
        >
          <MenuItem value="">— None —</MenuItem>
          {materialTypes.map((m) => <MenuItem key={m.id} value={String(m.id)}>{m.display_name || m.value}</MenuItem>)}
        </TextField>
        {!disabled && canAdd && (
          <Box sx={{ position: 'absolute', top: -8, right: 28, backgroundColor: 'background.paper', px: 1, zIndex: 1 }}>
            <Button
              size="small"
              onClick={() => { setError(''); setOpen(true); }}
              sx={{ textTransform: 'none', fontSize: '0.75rem', fontWeight: 500, minWidth: 'auto', px: 0.5, py: 0, color: 'primary.main', '&:hover': { backgroundColor: 'transparent', textDecoration: 'underline' } }}
            >
              + Add New
            </Button>
          </Box>
        )}
      </Box>
      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ pb: 2, pt: 4, px: 4 }}>
          <Typography variant="h5" fontWeight={700}>Add material type</Typography>
          <Typography variant="body2" color="text.secondary" mt={1}>It will be available everywhere material types are used.</Typography>
        </DialogTitle>
        <DialogContent sx={{ pt: 3, px: 4 }}>
          {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>{error}</Alert>}
          <TextField
            fullWidth autoFocus label="Material type" placeholder="e.g. Batteries" value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); create(); } }}
            sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
          />
        </DialogContent>
        <DialogActions sx={{ px: 4, pb: 4, pt: 2 }}>
          <Button onClick={() => { setOpen(false); setName(''); setError(''); }} sx={{ minWidth: 100, borderRadius: 2 }}>Cancel</Button>
          <Button variant="contained" disabled={saving} onClick={create} sx={{ minWidth: 140, borderRadius: 2 }}>{saving ? 'Adding…' : 'Add & Select'}</Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default MaterialTypeSelect;
