import React, { useCallback, useEffect, useState } from 'react';
import {
  Box, Button, TextField, MenuItem, Dialog, DialogTitle, DialogContent, DialogActions, Typography, Alert,
  Stack, IconButton, Tooltip, CircularProgress,
} from '@mui/material';
import { IconPencil, IconTrash, IconCheck, IconX, IconPlus } from '@tabler/icons-react';
import apiService from '../../services/api';
import { useAuth } from '../../context/AuthContext';

// Same "+ Add New" link as the lead form.
const addNewSx = {
  textTransform: 'none', fontSize: '0.75rem', fontWeight: 500, minWidth: 'auto', px: 0.5, py: 0, color: 'primary.main',
  '&:hover': { backgroundColor: 'transparent', textDecoration: 'underline' },
};

/** Popup to add, rename and delete storage facilities. */
const ManageDialog = ({ open, facilities, onClose, onChanged }) => {
  const [name, setName] = useState('');
  const [editId, setEditId] = useState(null);
  const [editName, setEditName] = useState('');
  const [deleteId, setDeleteId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { if (open) { setName(''); setEditId(null); setDeleteId(null); setError(''); } }, [open]);

  const run = async (fn, after) => {
    setBusy(true); setError('');
    try {
      const res = await fn();
      if (res && res.success === false) throw new Error(res.message);
      await onChanged(after ? after(res) : undefined);
      setName(''); setEditId(null); setDeleteId(null);
    } catch (e) { setError(e.message || 'Could not save'); } finally { setBusy(false); }
  };

  const add = () => { if (name.trim()) run(() => apiService.createStorageFacility(name.trim()), (res) => ({ added: res.data })); };
  const rename = (f) => { if (editName.trim()) run(() => apiService.updateStorageFacility(f.id, editName.trim()), () => ({ renamed: { from: f.name, to: editName.trim() } })); };

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
      <DialogTitle sx={{ pb: 1, pt: 3, px: 3 }}>
        <Typography variant="h5" component="span" fontWeight={700} display="block">Storage facilities</Typography>
        <Typography variant="body2" color="text.secondary">Add, rename or delete the places where goods are stored.</Typography>
      </DialogTitle>
      <DialogContent sx={{ px: 3, pt: 1 }}>
        {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }} onClose={() => setError('')}>{error}</Alert>}
        <Stack direction="row" spacing={1} sx={{ pt: 1, mb: 2 }}>
          <TextField
            size="small" fullWidth autoFocus label="New facility name" value={name} onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} inputProps={{ maxLength: 100 }}
            sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
          />
          <Button variant="contained" startIcon={busy ? <CircularProgress size={14} color="inherit" /> : <IconPlus size={16} />} disabled={busy || !name.trim()} onClick={add} sx={{ borderRadius: 2 }}>Add</Button>
        </Stack>

        <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
          {facilities.length === 0 && <Typography variant="body2" color="text.secondary" sx={{ p: 2 }}>No facilities yet.</Typography>}
          {facilities.map((f, i) => (
            <Stack key={f.id} direction="row" alignItems="center" spacing={1} sx={{ px: 1.5, py: 0.75, minHeight: 52, borderTop: i ? '1px solid' : 0, borderColor: 'divider', bgcolor: deleteId === f.id ? 'error.light' : 'transparent' }}>
              {editId === f.id ? (
                <>
                  <TextField
                    size="small" fullWidth autoFocus value={editName} onChange={(e) => setEditName(e.target.value)} inputProps={{ maxLength: 100, 'aria-label': `Rename ${f.name}` }}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); rename(f); } if (e.key === 'Escape') { e.stopPropagation(); setEditId(null); } }}
                  />
                  <Tooltip title="Save"><span><IconButton size="small" color="primary" aria-label="Save name" disabled={busy || !editName.trim()} onClick={() => rename(f)}><IconCheck size={18} /></IconButton></span></Tooltip>
                  <Tooltip title="Cancel"><IconButton size="small" aria-label="Cancel rename" onClick={() => setEditId(null)}><IconX size={18} /></IconButton></Tooltip>
                </>
              ) : deleteId === f.id ? (
                <>
                  <Typography variant="body2" fontWeight={700} sx={{ flex: 1 }}>Delete {f.name}?</Typography>
                  <Button size="small" variant="contained" color="error" disabled={busy} onClick={() => run(() => apiService.deleteStorageFacility(f.id), () => ({ removed: f }))}>Delete</Button>
                  <Button size="small" color="inherit" disabled={busy} onClick={() => setDeleteId(null)}>Keep</Button>
                </>
              ) : (
                <>
                  <Typography variant="body2" fontWeight={600} sx={{ flex: 1 }}>{f.name}</Typography>
                  <Tooltip title="Rename"><IconButton size="small" aria-label={`Rename ${f.name}`} onClick={() => { setDeleteId(null); setEditId(f.id); setEditName(f.name); }}><IconPencil size={17} /></IconButton></Tooltip>
                  <Tooltip title="Delete"><IconButton size="small" color="error" aria-label={`Delete ${f.name}`} onClick={() => { setEditId(null); setDeleteId(f.id); }}><IconTrash size={17} /></IconButton></Tooltip>
                </>
              )}
            </Stack>
          ))}
        </Box>
        <Typography variant="caption" color="text.secondary" display="block" mt={1.5}>
          Deleting removes it from this list. Records that already use it keep showing it.
        </Typography>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose} disabled={busy}>Done</Button>
      </DialogActions>
    </Dialog>
  );
};

/**
 * Storage facility dropdown with "+ Add New". `valueKey` is 'id' (GRN) or 'name' (material tracking location).
 */
const StorageFacilitySelect = ({ value, onChange, valueKey = 'id', label = 'Storage facility', current, sx, ...fieldProps }) => {
  const { hasPermission } = useAuth();
  const canManage = hasPermission('grn.update') || hasPermission('warehouse.update');
  const [facilities, setFacilities] = useState([]);
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await apiService.getStorageFacilities();
      setFacilities(Array.isArray(res.data) ? res.data : []);
    } catch (_) { setFacilities([]); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const changed = async (info) => {
    await load();
    if (info?.added) onChange(String(info.added[valueKey]));
    if (info?.renamed && valueKey === 'name' && value === info.renamed.from) onChange(info.renamed.to);
    if (info?.removed && String(value) === String(info.removed[valueKey])) onChange('');
  };

  const options = facilities.map((f) => ({ key: f.id, value: String(f[valueKey]), label: f.name }));
  // Keep showing a value that is no longer in the list (deleted facility, or an older typed location).
  if (value && !options.some((o) => o.value === String(value))) options.push({ key: 'current', value: String(value), label: current || String(value) });

  return (
    <Box position="relative" sx={{ width: '100%', ...sx }}>
      <TextField select fullWidth label={label} value={value ? String(value) : ''} onChange={(e) => onChange(e.target.value)} {...fieldProps}>
        {!fieldProps.required && <MenuItem value=""><em>None</em></MenuItem>}
        {options.map((o) => <MenuItem key={o.key} value={o.value}>{o.label}</MenuItem>)}
      </TextField>
      {canManage && !fieldProps.disabled && (
        <Box sx={{ position: 'absolute', top: -9, right: 12, bgcolor: 'background.paper', px: 0.75, zIndex: 1 }}>
          <Button size="small" onClick={() => setOpen(true)} sx={addNewSx}>+ Add New</Button>
        </Box>
      )}
      <ManageDialog open={open} facilities={facilities} onClose={() => setOpen(false)} onChanged={changed} />
    </Box>
  );
};

export default StorageFacilitySelect;
