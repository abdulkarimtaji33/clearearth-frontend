import React, { useEffect, useMemo, useState } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions, Button, Box, Stack, Typography, Chip, TextField, Alert,
  CircularProgress, IconButton, Tooltip, InputAdornment, useMediaQuery,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { IconCheck, IconEyeOff, IconPencil, IconPlus, IconRefresh, IconX, IconDownload } from '@tabler/icons-react';
import apiService from '../../../services/api';

const MAX = 40;
const same = (a, b) => a.toLowerCase() === b.toLowerCase();

/** One line of the dialog state: every tag the line knows, each switched on (printed) or off. */
const toLine = (item, reset = false) => {
  const original = item.batch_tags || [];
  const saved = reset ? null : item.pdf_tags;
  const tags = original.map((name) => ({ name, own: false, on: saved ? saved.some((s) => same(s, name)) : true }));
  (saved || []).filter((s) => !original.some((o) => same(o, s))).forEach((name) => tags.push({ name, own: true, on: true }));
  return {
    id: item.id, itemName: item.item_name, batchCode: item.batch?.batch_code || '—',
    quantity: `${Number(item.quantity).toLocaleString('en-US', { maximumFractionDigits: 2 })} ${item.unit_of_measure || ''}`.trim(),
    original, tags,
  };
};

/** null = print the warehouse tags exactly as they are. */
const toPayload = (line) => {
  const printed = line.tags.filter((t) => t.on).map((t) => t.name);
  const untouched = line.tags.every((t) => t.on && !t.own) && line.tags.length === line.original.length;
  return { id: line.id, tags: untouched ? null : printed };
};

const TagChip = ({ tag, onToggle, onRename, onRemove }) => {
  const theme = useTheme();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(tag.name);

  const commit = () => {
    const next = value.trim().slice(0, MAX);
    setEditing(false);
    if (next && next !== tag.name) onRename(next);
    else setValue(tag.name);
  };

  if (editing) {
    return (
      <TextField
        size="small" autoFocus value={value} onChange={(e) => setValue(e.target.value)} onBlur={commit}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commit(); } if (e.key === 'Escape') { e.stopPropagation(); setValue(tag.name); setEditing(false); } }}
        inputProps={{ maxLength: MAX, 'aria-label': `Rename ${tag.name}` }} sx={{ width: 180, '& .MuiInputBase-input': { py: 0.5 } }}
      />
    );
  }

  return (
    <Box
      sx={{
        display: 'inline-flex', alignItems: 'center', borderRadius: 99, border: '1px solid',
        borderColor: tag.on ? alpha(theme.palette.primary.main, 0.45) : 'divider',
        bgcolor: tag.on ? alpha(theme.palette.primary.main, 0.1) : 'transparent', pr: 0.5,
      }}
    >
      <Box
        component="button" type="button" onClick={onToggle} aria-pressed={tag.on}
        title={tag.on ? 'Printed — click to hide' : 'Hidden — click to print'}
        sx={{
          display: 'inline-flex', alignItems: 'center', gap: 0.6, border: 0, background: 'none', cursor: 'pointer', font: 'inherit',
          pl: 1.25, pr: 0.75, py: 0.6, fontSize: '0.8rem', fontWeight: 600, borderRadius: 99,
          color: tag.on ? 'primary.main' : 'text.disabled', textDecoration: tag.on ? 'none' : 'line-through',
        }}
      >
        {tag.on ? <IconCheck size={14} /> : <IconEyeOff size={14} />}
        {tag.name}
      </Box>
      <Tooltip title="Rename on the gatepass">
        <IconButton size="small" aria-label={`Rename ${tag.name}`} onClick={() => { setValue(tag.name); setEditing(true); }} sx={{ p: 0.4 }}>
          <IconPencil size={13} />
        </IconButton>
      </Tooltip>
      {tag.own && (
        <Tooltip title="Remove">
          <IconButton size="small" aria-label={`Remove ${tag.name}`} onClick={onRemove} sx={{ p: 0.4 }}><IconX size={13} /></IconButton>
        </Tooltip>
      )}
    </Box>
  );
};

const AddTag = ({ onAdd }) => {
  const [value, setValue] = useState('');
  const add = () => { const v = value.trim().slice(0, MAX); if (v) onAdd(v); setValue(''); };
  return (
    <TextField
      size="small" placeholder="Add a tag" value={value} onChange={(e) => setValue(e.target.value)}
      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }}
      inputProps={{ maxLength: MAX, 'aria-label': 'Add a tag' }}
      InputProps={{ endAdornment: <InputAdornment position="end"><IconButton size="small" aria-label="Add tag" disabled={!value.trim()} onClick={add}><IconPlus size={15} /></IconButton></InputAdornment> }}
      sx={{ width: 170, '& .MuiInputBase-input': { py: 0.6, fontSize: '0.8rem' }, '& .MuiOutlinedInput-root': { borderRadius: 99 } }}
    />
  );
};

const GatepassTagsDialog = ({ open, outbound, onClose, onSaved }) => {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const [lines, setLines] = useState([]);
  const [saving, setSaving] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open && outbound) { setLines((outbound.items || []).map((i) => toLine(i))); setError(''); }
  }, [open, outbound]);

  const editLine = (id, fn) => setLines((all) => all.map((l) => (l.id === id ? { ...l, tags: fn(l.tags) } : l)));
  const addTo = (tags, name) => (tags.some((t) => same(t.name, name))
    ? tags.map((t) => (same(t.name, name) ? { ...t, on: true } : t))
    : [...tags, { name, own: true, on: true }]);
  // Renaming a warehouse tag keeps the original (hidden) and prints the new wording in its place.
  const rename = (tags, index, name) => {
    const tag = tags[index];
    if (tags.some((t, i) => i !== index && same(t.name, name))) return tags.map((t, i) => (i === index ? { ...t, on: false } : same(t.name, name) ? { ...t, on: true } : t));
    if (tag.own || same(tag.name, name)) return tags.map((t, i) => (i === index ? { ...t, name } : t));
    return [...tags.slice(0, index), { ...tag, on: false }, { name, own: true, on: true }, ...tags.slice(index + 1)];
  };

  const shared = useMemo(() => {
    const map = new Map();
    lines.forEach((l) => l.tags.forEach((t) => {
      const k = t.name.toLowerCase();
      const e = map.get(k) || { name: t.name, on: 0, total: 0 };
      e.total += 1; if (t.on) e.on += 1;
      map.set(k, e);
    }));
    return [...map.values()];
  }, [lines]);

  const toggleEverywhere = (entry) => {
    const next = entry.on < entry.total;
    setLines((all) => all.map((l) => ({ ...l, tags: l.tags.map((t) => (same(t.name, entry.name) ? { ...t, on: next } : t)) })));
  };

  const save = async (download) => {
    setSaving(download ? 'download' : 'save'); setError('');
    try {
      const res = await apiService.updateGatepassTags(outbound.id, lines.map(toPayload));
      if (!res.success) throw new Error(res.message || 'Could not save the tags');
      if (download) await apiService.downloadGatepassPdf(outbound.id, outbound.gatepass_number);
      onSaved(res.data);
    } catch (e) { setError(e.message); } finally { setSaving(''); }
  };

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} maxWidth="md" fullWidth fullScreen={fullScreen} PaperProps={{ sx: { borderRadius: fullScreen ? 0 : 3 } }}>
      <DialogTitle sx={{ pb: 1 }}>
        <Typography variant="h5" component="span" fontWeight={800} display="block">Tags on the gatepass</Typography>
        <Typography variant="body2" color="text.secondary">
          Click a tag to print or hide it. This only changes the gatepass; material tracking stays as it is.
        </Typography>
      </DialogTitle>
      <DialogContent dividers>
        {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>{error}</Alert>}

        {lines.length > 1 && shared.length > 0 && (
          <Box sx={{ p: 2, mb: 2, borderRadius: 2.5, bgcolor: 'action.hover' }}>
            <Typography variant="caption" fontWeight={800} color="text.secondary" display="block" mb={1}>ALL LINES AT ONCE</Typography>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              {shared.map((s) => (
                <Chip
                  key={s.name} clickable onClick={() => toggleEverywhere(s)} size="small"
                  color={s.on ? 'primary' : 'default'} variant={s.on === s.total ? 'filled' : 'outlined'}
                  label={s.on && s.on < s.total ? `${s.name} (${s.on} of ${s.total})` : s.name}
                  sx={{ fontWeight: 600, textDecoration: s.on ? 'none' : 'line-through' }}
                />
              ))}
            </Stack>
          </Box>
        )}

        <Stack spacing={1.5}>
          {lines.map((l) => {
            const printed = l.tags.filter((t) => t.on).length;
            return (
              <Box key={l.id} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2.5, p: 2 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={2} mb={1.25}>
                  <Box>
                    <Typography variant="subtitle2" fontWeight={800}>{l.itemName} · {l.quantity}</Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>{l.batchCode}</Typography>
                  </Box>
                  <Chip size="small" variant="outlined" color={printed ? 'primary' : 'default'} label={printed ? `${printed} printed` : 'No tags printed'} />
                </Stack>
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap alignItems="center">
                  {l.tags.map((t, i) => (
                    <TagChip
                      key={`${t.name}-${i}`} tag={t}
                      onToggle={() => editLine(l.id, (tags) => tags.map((x, j) => (j === i ? { ...x, on: !x.on } : x)))}
                      onRename={(name) => editLine(l.id, (tags) => rename(tags, i, name))}
                      onRemove={() => editLine(l.id, (tags) => tags.filter((_, j) => j !== i))}
                    />
                  ))}
                  <AddTag onAdd={(name) => editLine(l.id, (tags) => addTo(tags, name))} />
                </Stack>
              </Box>
            );
          })}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2, flexWrap: 'wrap', gap: 1 }}>
        <Button color="inherit" startIcon={<IconRefresh size={16} />} disabled={Boolean(saving)} onClick={() => setLines((outbound.items || []).map((i) => toLine(i, true)))} sx={{ mr: 'auto' }}>
          Reset to warehouse tags
        </Button>
        <Button color="inherit" onClick={onClose} disabled={Boolean(saving)}>Cancel</Button>
        <Button variant="outlined" disabled={Boolean(saving)} startIcon={saving === 'save' ? <CircularProgress size={16} color="inherit" /> : null} onClick={() => save(false)}>Save</Button>
        <Button variant="contained" disabled={Boolean(saving)} startIcon={saving === 'download' ? <CircularProgress size={16} color="inherit" /> : <IconDownload size={16} />} onClick={() => save(true)}>
          {saving === 'download' ? 'Downloading…' : 'Save and download'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default GatepassTagsDialog;
