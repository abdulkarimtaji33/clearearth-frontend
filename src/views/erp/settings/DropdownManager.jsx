import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert, Box, Button, Chip, CircularProgress, IconButton, InputAdornment, MenuItem, Paper, Snackbar, Stack, Switch, TextField,
  ToggleButton, ToggleButtonGroup, Tooltip, Typography, useMediaQuery,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  IconArrowDown, IconArrowUp, IconCheck, IconListDetails, IconPencil, IconPlus, IconSearch, IconX, IconEyeOff, IconLock,
} from '@tabler/icons-react';
import PageContainer from '../../../components/container/PageContainer';
import apiService from '../../../services/api';

const GROUP_ORDER = ['Sales & CRM', 'Products & materials', 'Operations', 'Fleet', 'Accounts', 'General'];

/** One value row: inline rename, visible / hidden switch, order arrows. */
const ValueRow = ({ item, index, count, reorderable, hasCode, canMove, onRename, onToggle, onMove }) => {
  const theme = useTheme();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(item.label);
  const inputRef = useRef(null);
  useEffect(() => { setDraft(item.label); }, [item.label]);
  useEffect(() => { if (editing) inputRef.current?.select(); }, [editing]);

  const save = async () => {
    const next = draft.trim();
    if (!next || next === item.label) { setDraft(item.label); setEditing(false); return; }
    const ok = await onRename(item, next);
    if (ok) setEditing(false);
  };

  return (
    <Stack
      direction="row" alignItems="center" spacing={1.5}
      sx={{ px: 2, py: 1.1, opacity: item.active ? 1 : 0.62, transition: 'background-color .15s', '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.03) } }}
    >
      {reorderable && (
        <Stack sx={{ flexShrink: 0 }}>
          <IconButton size="small" disabled={!canMove || index === 0} onClick={() => onMove(item, -1)} sx={{ p: 0.15 }}><IconArrowUp size={15} /></IconButton>
          <IconButton size="small" disabled={!canMove || index === count - 1} onClick={() => onMove(item, 1)} sx={{ p: 0.15 }}><IconArrowDown size={15} /></IconButton>
        </Stack>
      )}
      <Typography variant="caption" color="text.disabled" sx={{ width: 26, textAlign: 'right', flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>{index + 1}</Typography>

      <Box sx={{ flex: 1, minWidth: 0 }}>
        {editing ? (
          <TextField
            inputRef={inputRef} size="small" fullWidth autoFocus value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') { setDraft(item.label); setEditing(false); } }}
            InputProps={{
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton size="small" color="primary" onClick={save}><IconCheck size={18} /></IconButton>
                  <IconButton size="small" onClick={() => { setDraft(item.label); setEditing(false); }}><IconX size={18} /></IconButton>
                </InputAdornment>
              ),
            }}
          />
        ) : (
          <Stack direction="row" alignItems="center" spacing={1}>
            <Typography variant="body1" fontWeight={600} noWrap sx={{ textDecoration: item.active ? 'none' : 'line-through', textDecorationColor: alpha(theme.palette.text.primary, 0.4) }}>{item.label}</Typography>
            <Tooltip title="Rename"><IconButton size="small" onClick={() => setEditing(true)} sx={{ color: 'text.secondary' }}><IconPencil size={15} /></IconButton></Tooltip>
          </Stack>
        )}
      </Box>

      {hasCode && item.value && (
        <Tooltip title="Internal code. It never changes, so existing records keep working after a rename.">
          <Chip size="small" label={item.value} sx={{ fontFamily: 'monospace', fontSize: '0.72rem', height: 22, borderRadius: 1.5, display: { xs: 'none', md: 'inline-flex' } }} />
        </Tooltip>
      )}
      {!item.active && <Chip size="small" icon={<IconEyeOff size={13} />} label="Hidden" sx={{ height: 22, fontWeight: 700 }} />}
      <Tooltip title={item.active ? 'Visible in dropdowns. Switch off to hide it.' : 'Hidden from dropdowns. Switch on to show it again.'}>
        <Switch checked={item.active} onChange={(e) => onToggle(item, e.target.checked)} />
      </Tooltip>
    </Stack>
  );
};

const DropdownManager = () => {
  const theme = useTheme();
  const narrow = useMediaQuery(theme.breakpoints.down('md'));
  const [cats, setCats] = useState([]);
  const [loadingCats, setLoadingCats] = useState(true);
  const [catError, setCatError] = useState('');
  const [selected, setSelected] = useState('');
  const [catSearch, setCatSearch] = useState('');
  const [items, setItems] = useState([]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [newName, setNewName] = useState('');
  const [adding, setAdding] = useState(false);
  const [view, setView] = useState('all');
  const [query, setQuery] = useState('');
  const [toast, setToast] = useState(null);

  const cat = cats.find((c) => c.key === selected);
  const say = (message, severity = 'success') => setToast({ message, severity });

  const loadCats = useCallback(async (keepSelection = true) => {
    try {
      const res = await apiService.get('/dropdown-admin');
      const list = res?.data || [];
      setCats(list);
      setCatError('');
      if (!keepSelection || !list.some((c) => c.key === selected)) setSelected((prev) => (list.some((c) => c.key === prev) ? prev : (list[0]?.key || '')));
    } catch (e) {
      setCatError(e.message || 'Could not load the dropdowns');
    } finally {
      setLoadingCats(false);
    }
  }, [selected]);

  useEffect(() => { loadCats(false); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  useEffect(() => {
    if (!selected) return undefined;
    let alive = true;
    setLoadingItems(true);
    setQuery(''); setView('all'); setNewName('');
    apiService.get(`/dropdown-admin/${selected}`)
      .then((res) => { if (alive) setItems(res?.data || []); })
      .catch((e) => { if (alive) { setItems([]); say(e.message || 'Could not load the values', 'error'); } })
      .finally(() => { if (alive) setLoadingItems(false); });
    return () => { alive = false; };
  }, [selected]);

  const refreshCounts = (list) => setCats((prev) => prev.map((c) => (c.key === selected ? { ...c, total: list.length, active: list.filter((i) => i.active).length } : c)));

  const add = async () => {
    const label = newName.trim();
    if (!label || adding) return;
    try {
      setAdding(true);
      const res = await apiService.post(`/dropdown-admin/${selected}`, { label });
      const next = [...items, res.data];
      setItems(next); refreshCounts(next); setNewName('');
      say(`"${res.data.label}" added`);
    } catch (e) {
      say(e.message || 'Could not add it', 'error');
    } finally {
      setAdding(false);
    }
  };

  const patch = async (item, body) => {
    const res = await apiService.put(`/dropdown-admin/${selected}/${item.id}`, body);
    return res.data;
  };

  const rename = async (item, label) => {
    try {
      const saved = await patch(item, { label });
      setItems((prev) => prev.map((i) => (i.id === item.id ? saved : i)));
      say('Renamed');
      return true;
    } catch (e) {
      say(e.message || 'Could not rename it', 'error');
      return false;
    }
  };

  const toggle = async (item, active) => {
    const before = items;
    const optimistic = items.map((i) => (i.id === item.id ? { ...i, active } : i));
    setItems(optimistic); refreshCounts(optimistic);
    try {
      await patch(item, { active });
      say(active ? `"${item.label}" is visible again` : `"${item.label}" is hidden from dropdowns`);
    } catch (e) {
      setItems(before); refreshCounts(before);
      say(e.message || 'Could not save', 'error');
    }
  };

  const move = async (item, delta) => {
    const from = items.findIndex((i) => i.id === item.id);
    const to = from + delta;
    if (from < 0 || to < 0 || to >= items.length) return;
    const before = items;
    const next = [...items];
    [next[from], next[to]] = [next[to], next[from]];
    setItems(next);
    try {
      await apiService.put(`/dropdown-admin/${selected}/reorder`, { ids: next.map((i) => i.id) });
    } catch (e) {
      setItems(before);
      say(e.message || 'Could not save the order', 'error');
    }
  };

  const filtering = Boolean(query.trim()) || view !== 'all';
  const shown = useMemo(() => items.filter((i) => (
    (view === 'all' || (view === 'active' ? i.active : !i.active))
    && (!query.trim() || i.label.toLowerCase().includes(query.trim().toLowerCase()) || String(i.value || '').toLowerCase().includes(query.trim().toLowerCase()))
  )), [items, view, query]);

  const grouped = useMemo(() => {
    const q = catSearch.trim().toLowerCase();
    const list = cats.filter((c) => !q || c.label.toLowerCase().includes(q) || (c.description || '').toLowerCase().includes(q));
    return GROUP_ORDER.map((g) => ({ group: g, list: list.filter((c) => c.group === g) })).filter((g) => g.list.length);
  }, [cats, catSearch]);

  const hiddenCount = items.filter((i) => !i.active).length;

  return (
    <PageContainer title="Dropdowns" description="Manage dropdown values">
      <Stack direction="row" spacing={2} alignItems="center" mb={3}>
        <Box sx={{ width: 52, height: 52, borderRadius: 3, bgcolor: alpha(theme.palette.primary.main, 0.1), color: 'primary.main', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <IconListDetails size={26} />
        </Box>
        <Box>
          <Typography variant="h4" fontWeight={800}>Dropdowns</Typography>
          <Typography variant="body2" color="text.secondary">Every dropdown in the system in one place. Add, rename, reorder, or hide values. Nothing is ever deleted: hidden values stay on the records that already use them.</Typography>
        </Box>
      </Stack>

      <Alert
        severity="warning" icon={<IconLock size={20} />}
        sx={{ mb: 2.5, borderRadius: 2.5, alignItems: 'center', border: '1px solid', borderColor: 'warning.main', fontWeight: 600 }}
      >
        Dropdowns are sensitive and connected to existing data. Deletion is not allowed.
      </Alert>
      {catError && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>{catError}</Alert>}

      {loadingCats ? (
        <Box display="flex" justifyContent="center" py={10}><CircularProgress /></Box>
      ) : (
        <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: '1fr', md: '320px 1fr' }, alignItems: 'start' }}>
          {/* ---- dropdown list ---- */}
          {narrow ? (
            <TextField select size="small" label="Dropdown" value={selected} onChange={(e) => setSelected(e.target.value)} fullWidth>
              {cats.map((c) => <MenuItem key={c.key} value={c.key}>{c.label} ({c.active}/{c.total})</MenuItem>)}
            </TextField>
          ) : (
            <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden', position: 'sticky', top: 90 }}>
              <Box sx={{ p: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
                <TextField
                  size="small" fullWidth placeholder="Find a dropdown" value={catSearch} onChange={(e) => setCatSearch(e.target.value)}
                  InputProps={{ startAdornment: <InputAdornment position="start"><IconSearch size={16} /></InputAdornment> }}
                />
              </Box>
              <Box sx={{ maxHeight: 'calc(100vh - 260px)', overflowY: 'auto', py: 0.5 }}>
                {grouped.length === 0 && <Typography variant="body2" color="text.secondary" sx={{ p: 2 }}>No dropdown matches.</Typography>}
                {grouped.map(({ group, list }) => (
                  <Box key={group} sx={{ py: 0.5 }}>
                    <Typography variant="caption" fontWeight={800} color="text.secondary" sx={{ px: 2, py: 0.75, display: 'block', textTransform: 'uppercase', letterSpacing: 0.6, fontSize: '0.66rem' }}>{group}</Typography>
                    {list.map((c) => {
                      const on = c.key === selected;
                      return (
                        <Box
                          key={c.key} onClick={() => setSelected(c.key)}
                          sx={{
                            mx: 1, px: 1.5, py: 0.9, borderRadius: 2, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 1,
                            bgcolor: on ? alpha(theme.palette.primary.main, 0.1) : 'transparent', color: on ? 'primary.main' : 'text.primary',
                            borderLeft: '3px solid', borderLeftColor: on ? 'primary.main' : 'transparent',
                            '&:hover': { bgcolor: on ? alpha(theme.palette.primary.main, 0.12) : 'action.hover' },
                          }}
                        >
                          <Typography variant="body2" fontWeight={on ? 800 : 600} sx={{ flex: 1 }} noWrap>{c.label}</Typography>
                          <Chip size="small" label={c.total} sx={{ height: 20, minWidth: 28, fontWeight: 700, fontSize: '0.7rem', bgcolor: on ? alpha(theme.palette.primary.main, 0.16) : undefined }} />
                        </Box>
                      );
                    })}
                  </Box>
                ))}
              </Box>
            </Paper>
          )}

          {/* ---- values ---- */}
          <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden' }}>
            {cat && (
              <>
                <Box sx={{ p: 2.5, borderBottom: '1px solid', borderColor: 'divider', bgcolor: alpha(theme.palette.primary.main, 0.03) }}>
                  <Stack direction="row" alignItems="flex-start" justifyContent="space-between" flexWrap="wrap" gap={1.5}>
                    <Box>
                      <Typography variant="h5" fontWeight={800}>{cat.label}</Typography>
                      <Typography variant="body2" color="text.secondary">{cat.description}</Typography>
                    </Box>
                    <Stack direction="row" spacing={1}>
                      <Chip size="small" color="success" variant="outlined" label={`${items.length - hiddenCount} visible`} sx={{ fontWeight: 700 }} />
                      {hiddenCount > 0 && <Chip size="small" variant="outlined" label={`${hiddenCount} hidden`} sx={{ fontWeight: 700 }} />}
                    </Stack>
                  </Stack>
                  {cat.workflow && (
                    <Alert severity="info" sx={{ mt: 2, borderRadius: 2 }}>
                      The system uses these values to drive its workflow. Renaming and reordering are always safe. Hide a value only if it is truly not needed any more.
                    </Alert>
                  )}
                  <Stack direction="row" spacing={1} mt={2}>
                    <TextField
                      fullWidth size="small" placeholder={`Add a value to ${cat.label.toLowerCase()}`} value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }}
                      sx={{ bgcolor: 'background.paper' }}
                    />
                    <Button variant="contained" disabled={!newName.trim() || adding} startIcon={<IconPlus size={18} />} onClick={add} sx={{ borderRadius: 2, px: 2.5, whiteSpace: 'nowrap' }}>
                      {adding ? 'Adding…' : 'Add'}
                    </Button>
                  </Stack>
                </Box>

                <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap sx={{ px: 2, py: 1.25, borderBottom: '1px solid', borderColor: 'divider' }}>
                  <TextField
                    size="small" placeholder="Search values" value={query} onChange={(e) => setQuery(e.target.value)} sx={{ width: { xs: '100%', sm: 240 } }}
                    InputProps={{ startAdornment: <InputAdornment position="start"><IconSearch size={16} /></InputAdornment> }}
                  />
                  <ToggleButtonGroup size="small" exclusive value={view} onChange={(_, v) => v && setView(v)}>
                    <ToggleButton value="all" sx={{ textTransform: 'none', px: 1.75 }}>All</ToggleButton>
                    <ToggleButton value="active" sx={{ textTransform: 'none', px: 1.75 }}>Visible</ToggleButton>
                    <ToggleButton value="hidden" sx={{ textTransform: 'none', px: 1.75 }}>Hidden</ToggleButton>
                  </ToggleButtonGroup>
                  {cat.reorderable && filtering && <Typography variant="caption" color="text.secondary">Clear the search and filter to change the order.</Typography>}
                  {!cat.reorderable && <Typography variant="caption" color="text.secondary">This list is sorted by name.</Typography>}
                </Stack>

                {loadingItems ? (
                  <Box display="flex" justifyContent="center" py={8}><CircularProgress size={28} /></Box>
                ) : shown.length === 0 ? (
                  <Box sx={{ py: 8, textAlign: 'center' }}>
                    <Typography fontWeight={700} color="text.secondary">{items.length === 0 ? 'No values yet' : 'Nothing matches'}</Typography>
                    <Typography variant="body2" color="text.disabled">{items.length === 0 ? 'Add the first value above.' : 'Try a different search or filter.'}</Typography>
                  </Box>
                ) : (
                  <Stack divider={<Box sx={{ borderBottom: '1px solid', borderColor: 'divider' }} />} sx={{ maxHeight: '58vh', overflowY: 'auto' }}>
                    {shown.map((item) => (
                      <ValueRow
                        key={item.id} item={item} index={items.findIndex((i) => i.id === item.id)} count={items.length}
                        reorderable={cat.reorderable} hasCode={cat.hasCode} canMove={!filtering}
                        onRename={rename} onToggle={toggle} onMove={move}
                      />
                    ))}
                  </Stack>
                )}
              </>
            )}
          </Paper>
        </Box>
      )}

      <Snackbar open={Boolean(toast)} autoHideDuration={3200} onClose={() => setToast(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        {toast ? <Alert severity={toast.severity} variant="filled" onClose={() => setToast(null)} sx={{ borderRadius: 2 }}>{toast.message}</Alert> : undefined}
      </Snackbar>
    </PageContainer>
  );
};

export default DropdownManager;
