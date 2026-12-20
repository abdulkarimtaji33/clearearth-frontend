import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert, Autocomplete, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Grid, IconButton,
  Stack, TextField, ToggleButton, ToggleButtonGroup, Typography, useMediaQuery,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { IconCamera, IconCheck, IconCopy, IconPlus, IconTrash, IconX } from '@tabler/icons-react';
import apiService from '../../../services/api';
import StorageFacilitySelect from '../../../components/erp/StorageFacilitySelect';
import { GRADES } from './assetShared';

const STARTER_LABELS = ['CPU', 'RAM', 'Storage'];
const starterSpecs = () => STARTER_LABELS.map((label) => ({ label, value: '' }));
const fromPrefill = (p = {}) => ({
  itemName: p.itemName || '', make: p.make || '', model: p.model || '', serialNumber: p.serialNumber || '',
  conditionGrade: '', location: p.location || '', notes: '', specs: starterSpecs(),
});
const fromAsset = (a) => ({
  itemName: a.item_name || '', make: a.make || '', model: a.model || '', serialNumber: a.serial_number || '',
  conditionGrade: a.condition_grade || '', location: a.location || '', notes: a.notes || '',
  specs: a.specs?.length ? a.specs.map((s) => ({ ...s })) : starterSpecs(),
});

const Section = ({ title, action, children }) => (
  <Box>
    <Stack direction="row" alignItems="center" justifyContent="space-between" mb={1.5} flexWrap="wrap" gap={1}>
      <Typography variant="subtitle2" fontWeight={800} sx={{ textTransform: 'uppercase', letterSpacing: 0.6, color: 'text.secondary' }}>{title}</Typography>
      {action}
    </Stack>
    {children}
  </Box>
);

/**
 * Record a new asset from a batch, or edit one. "Save & record next" keeps the dialog open with the same make, model
 * and configuration, so a stack of similar units only needs the serial number and whatever differs.
 */
const AssetForm = ({ open, onClose, onSaved, batchId, batch, asset = null }) => {
  const theme = useTheme();
  const small = useMediaQuery(theme.breakpoints.down('sm'));
  const editing = Boolean(asset);
  const locked = editing && ['sold', 'scrapped'].includes(asset.status);
  const [form, setForm] = useState(fromPrefill());
  const [photos, setPhotos] = useState([]);
  const [labels, setLabels] = useState(STARTER_LABELS);
  const [last, setLast] = useState(null);
  const [room, setRoom] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [duplicate, setDuplicate] = useState('');
  const serialRef = useRef(null);
  const fileRef = useRef(null);
  // A new unit that is saved but whose photos failed to upload is retried as an edit, never created twice.
  const [savedId, setSavedId] = useState(null);

  useEffect(() => {
    if (!open) return;
    setError(''); setDone(''); setDuplicate(''); setPhotos([]); setSavedId(null);
    setForm(editing ? fromAsset(asset) : fromPrefill(batch?.prefill));
    setLast(editing ? null : batch?.assets?.[0] || null);
    setRoom(batch?.room || 0);
    apiService.get('/assets/spec-labels').then((r) => setLabels(r?.data || STARTER_LABELS)).catch(() => {});
    // Only when the dialog opens: reloading the batch behind it must not wipe what is being typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const previews = useMemo(() => photos.map((f) => URL.createObjectURL(f)), [photos]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const setSpec = (i, patch) => setForm((f) => ({ ...f, specs: f.specs.map((s, j) => (j === i ? { ...s, ...patch } : s)) }));

  const checkSerial = async () => {
    const serial = form.serialNumber.trim();
    setDuplicate('');
    if (!serial) return;
    try {
      const except = asset?.id || savedId;
      const r = await apiService.get('/assets/check-serial', { serial, ...(except ? { exceptId: except } : {}) });
      setDuplicate(r?.data?.usedBy || '');
    } catch (e) { /* the warning is optional; saving still works */ }
  };

  const copyLast = () => {
    setForm((f) => ({
      ...f,
      make: last.make || f.make,
      model: last.model || f.model,
      conditionGrade: last.condition_grade || f.conditionGrade,
      location: last.location || f.location,
      specs: last.specs?.length ? last.specs.map((s) => ({ ...s })) : f.specs,
    }));
  };

  const save = async (andNext) => {
    setSaving(true); setError(''); setDone('');
    try {
      const id = asset?.id || savedId;
      const res = id
        ? await apiService.put(`/assets/${id}`, form)
        : await apiService.post(`/assets/batch/${batchId}`, form);
      let saved = res.data;
      if (!id) setSavedId(saved.id);
      if (photos.length) {
        const data = new FormData();
        photos.forEach((f) => data.append('photos', f));
        saved = (await apiService.post(`/assets/${saved.id}/photos`, data)).data;
        setPhotos([]);
      }
      onSaved?.(saved);
      if (andNext) {
        setSavedId(null);
        setLast(saved);
        setRoom((n) => Math.max(0, n - 1));
        setForm((f) => ({ ...f, serialNumber: '', notes: '' }));
        setDuplicate('');
        setDone(`${saved.asset_code} saved. Enter the next unit.`);
        setTimeout(() => serialRef.current?.focus(), 50);
      } else {
        onClose();
      }
    } catch (e) {
      setError(e.message || 'Could not save the asset');
    } finally {
      setSaving(false);
    }
  };

  // With a barcode scanner the scan ends with Enter: move to the next field instead of doing nothing.
  const serialEnter = (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    checkSerial();
    document.getElementById('asset-spec-value-0')?.focus();
  };

  const canSaveNext = !editing && room > 1;

  return (
    <Dialog open={open} onClose={() => !saving && onClose()} maxWidth="md" fullWidth fullScreen={small}>
      <DialogTitle sx={{ pb: 1 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={2}>
          <Box>
            <Typography variant="h5" fontWeight={800}>{editing ? `Edit ${asset.asset_code}` : 'Record asset'}</Typography>
            <Typography variant="body2" color="text.secondary">
              {editing ? asset.item_name : `${batch?.prefill?.itemName || ''} · ${room} of this batch still to record`}
            </Typography>
          </Box>
          <IconButton onClick={onClose} disabled={saving} aria-label="Close"><IconX size={20} /></IconButton>
        </Stack>
      </DialogTitle>
      <DialogContent dividers>
        {done && <Alert severity="success" icon={<IconCheck size={18} />} sx={{ mb: 2, borderRadius: 2 }} onClose={() => setDone('')}>{done}</Alert>}
        {locked && <Alert severity="info" sx={{ mb: 2, borderRadius: 2 }}>This asset has left stock. Only its notes and photos can change.</Alert>}
        <Stack spacing={3}>
          <Section
            title="The unit"
            action={!editing && last ? (
              <Button size="small" variant="outlined" startIcon={<IconCopy size={16} />} onClick={copyLast} sx={{ borderRadius: 2 }}>
                Copy from {last.asset_code}
              </Button>
            ) : null}
          >
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  fullWidth autoFocus inputRef={serialRef} label="Serial number" placeholder="Type the serial number" value={form.serialNumber}
                  onChange={(e) => set('serialNumber', e.target.value)} onBlur={checkSerial} onKeyDown={serialEnter} disabled={locked}
                  helperText={duplicate ? `Already recorded on ${duplicate}. Check it before saving.` : ''}
                  FormHelperTextProps={{ sx: { color: 'warning.main', fontWeight: 700 } }}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <ToggleButtonGroup
                  exclusive fullWidth value={form.conditionGrade} disabled={locked}
                  onChange={(_, v) => set('conditionGrade', v || '')} aria-label="Condition grade"
                >
                  {GRADES.map((g) => (
                    <ToggleButton key={g.value} value={g.value} color={g.color} sx={{ py: 0.6, textTransform: 'none', flexDirection: 'column', lineHeight: 1.2 }}>
                      <Box component="span" fontWeight={800}>Grade {g.value}</Box>
                      <Box component="span" sx={{ fontSize: '0.68rem' }}>{g.hint}</Box>
                    </ToggleButton>
                  ))}
                </ToggleButtonGroup>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}><TextField fullWidth label="Make" placeholder="Dell, HP, Apple" value={form.make} onChange={(e) => set('make', e.target.value)} disabled={locked} /></Grid>
              <Grid size={{ xs: 12, sm: 6 }}><TextField fullWidth label="Model" placeholder="Latitude 5420" value={form.model} onChange={(e) => set('model', e.target.value)} disabled={locked} /></Grid>
              <Grid size={{ xs: 12, sm: 6 }}><TextField fullWidth label="Item" value={form.itemName} onChange={(e) => set('itemName', e.target.value)} disabled={locked} /></Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <StorageFacilitySelect valueKey="name" label="Storage facility" value={form.location} onChange={(v) => set('location', v)} disabled={locked} />
              </Grid>
            </Grid>
          </Section>

          <Section title="Configuration">
            <Stack spacing={1.25}>
              {form.specs.map((s, i) => (
                <Stack key={i} direction="row" spacing={1} alignItems="center">
                  <Autocomplete
                    freeSolo disableClearable size="small" options={labels} inputValue={s.label} disabled={locked}
                    onInputChange={(_, v) => setSpec(i, { label: v })} sx={{ width: { xs: 140, sm: 220 }, flexShrink: 0 }}
                    renderInput={(params) => <TextField {...params} label="Detail" />}
                  />
                  <TextField id={`asset-spec-value-${i}`} size="small" fullWidth label="Value" value={s.value} onChange={(e) => setSpec(i, { value: e.target.value })} disabled={locked} />
                  <IconButton size="small" aria-label="Remove detail" disabled={locked} onClick={() => set('specs', form.specs.filter((_, j) => j !== i))}><IconTrash size={17} /></IconButton>
                </Stack>
              ))}
              <Box>
                <Button size="small" startIcon={<IconPlus size={15} />} disabled={locked} onClick={() => set('specs', [...form.specs, { label: '', value: '' }])}>Add detail</Button>
              </Box>
            </Stack>
          </Section>

          <Section title="Photos & notes">
            <Stack direction="row" spacing={1.25} flexWrap="wrap" useFlexGap mb={2}>
              {previews.map((u, i) => (
                <Box key={u} sx={{ position: 'relative', width: 84, height: 84 }}>
                  <Box component="img" src={u} alt="" sx={{ width: 84, height: 84, objectFit: 'cover', borderRadius: 2, border: '1px solid', borderColor: 'divider' }} />
                  <IconButton
                    size="small" aria-label="Remove photo" onClick={() => setPhotos((p) => p.filter((_, j) => j !== i))}
                    sx={{ position: 'absolute', top: -8, right: -8, bgcolor: 'background.paper', boxShadow: 1, '&:hover': { bgcolor: 'background.paper' } }}
                  >
                    <IconX size={13} />
                  </IconButton>
                </Box>
              ))}
              <Button
                onClick={() => fileRef.current?.click()}
                sx={{ width: 84, height: 84, borderRadius: 2, border: '1px dashed', borderColor: 'primary.main', bgcolor: alpha(theme.palette.primary.main, 0.04), flexDirection: 'column', gap: 0.5, textTransform: 'none', fontSize: '0.72rem' }}
              >
                <IconCamera size={22} />
                Add photo
              </Button>
              <input
                ref={fileRef} type="file" accept="image/*" multiple hidden
                onChange={(e) => { const picked = Array.from(e.target.files || []); setPhotos((p) => [...p, ...picked].slice(0, 10)); e.target.value = ''; }}
              />
            </Stack>
            <TextField fullWidth multiline minRows={2} label="Notes" placeholder="Scratches, missing keys, anything worth knowing" value={form.notes} onChange={(e) => set('notes', e.target.value)} />
          </Section>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 1.75, flexWrap: 'wrap', gap: 1 }}>
        {error && <Alert severity="error" sx={{ flex: '1 1 100%', borderRadius: 2 }}>{error}</Alert>}
        {saving && <CircularProgress size={22} />}
        <Button onClick={onClose} disabled={saving} color="inherit">Close</Button>
        <Button variant={canSaveNext ? 'outlined' : 'contained'} onClick={() => save(false)} disabled={saving} sx={{ borderRadius: 2 }}>Save</Button>
        {canSaveNext && (
          <Button variant="contained" onClick={() => save(true)} disabled={saving} sx={{ borderRadius: 2 }}>Save & record next</Button>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default AssetForm;
