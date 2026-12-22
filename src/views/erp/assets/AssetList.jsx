import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert, Box, Chip, CircularProgress, InputAdornment, Link, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead,
  TablePagination, TableRow, TextField, Typography, Tab, Tabs,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { IconSearch } from '@tabler/icons-react';
import { useNavigate } from 'react-router';
import PageContainer from '../../../components/container/PageContainer';
import FilterPanel, { FilterGroup } from '../../../components/erp/FilterPanel';
import FilterSelect from '../../../components/erp/FilterSelect';
import apiService from '../../../services/api';
import AssetSalesReport from './AssetSalesReport';
import { ASSET_STATUS, GRADES, GradeChip, StatusChip } from './assetShared';

const HEAD = ['Asset', 'Make / model', 'Serial', 'Configuration', 'Grade', 'Status', 'Source'];

const AssetList = () => {
  const theme = useTheme();
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState({});
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [grade, setGrade] = useState('');
  const [materialTypeId, setMaterialTypeId] = useState('');
  const [materialTypes, setMaterialTypes] = useState([]);
  const [tab, setTab] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const t = setTimeout(() => { setQuery(search.trim()); setPage(0); }, 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    Promise.all([apiService.getMaterialTypes(), apiService.get('/warehouse/meta').catch(() => null)])
      .then(([types, meta]) => {
        const all = Array.isArray(types?.data) ? types.data : types?.data?.items || [];
        const allowed = meta?.data?.materialTypeIds;
        setMaterialTypes(allowed ? all.filter((m) => allowed.includes(m.id)) : all);
      })
      .catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setError('');
      const params = { page: page + 1, pageSize };
      if (query) params.search = query;
      if (status) params.status = status;
      if (grade) params.grade = grade;
      if (materialTypeId) params.materialTypeId = materialTypeId;
      const res = await apiService.get('/assets', params);
      setRows(res.data || []);
      setTotal(res.pagination?.totalItems || 0);
      setCounts(res.summary?.byStatus || {});
    } catch (e) {
      setError(e.message || 'Could not load assets');
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, query, status, grade, materialTypeId]);

  useEffect(() => { load(); }, [load]);

  const pick = (setter) => (v) => { setter(v); setPage(0); };
  const typeName = materialTypes.find((m) => String(m.id) === String(materialTypeId))?.display_name;
  const chips = [
    status && { key: 'status', label: 'Status', value: ASSET_STATUS[status].label, onDelete: () => pick(setStatus)('') },
    grade && { key: 'grade', label: 'Grade', value: grade, onDelete: () => pick(setGrade)('') },
    materialTypeId && { key: 'type', label: 'Material type', value: typeName || materialTypeId, onDelete: () => pick(setMaterialTypeId)('') },
  ].filter(Boolean);
  const allCount = Object.values(counts).reduce((n, v) => n + v, 0);
  const tiles = [{ key: '', label: 'All assets', n: allCount, color: 'primary' }, ...Object.entries(ASSET_STATUS).map(([key, s]) => ({ key, label: s.label, n: counts[key] || 0, color: s.color }))];
  const filtered = Boolean(query || chips.length);

  return (
    <PageContainer title="Assets">
      <Box sx={{ pb: 4 }}>
        <Box mb={2.5}>
          <Typography variant="h4" fontWeight={800}>Assets</Typography>
          <Typography variant="body2" color="text.secondary">Single units recorded from material tracking, each with its own details, photos and history.</Typography>
        </Box>

        <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2.5, borderBottom: 1, borderColor: 'divider' }}>
          <Tab label="All assets" sx={{ textTransform: 'none', fontWeight: 700 }} />
          <Tab label="Sales report" sx={{ textTransform: 'none', fontWeight: 700 }} />
        </Tabs>
        {tab === 1 && <AssetSalesReport />}

        {tab === 0 && (<>
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(5, 1fr)' }, mb: 2.5 }}>
          {tiles.map((t) => {
            const on = status === t.key;
            return (
              <Paper
                key={t.key || 'all'} component="button" type="button" variant="outlined" onClick={() => pick(setStatus)(t.key)} aria-pressed={on}
                sx={{
                  p: 1.75, borderRadius: 3, textAlign: 'left', cursor: 'pointer', font: 'inherit', color: 'inherit',
                  borderColor: on ? `${t.color}.main` : 'divider', borderWidth: on ? 2 : 1,
                  bgcolor: on ? alpha(theme.palette[t.color].main, 0.08) : 'background.paper',
                }}
              >
                <Typography variant="h4" fontWeight={800} color={`${t.color}.main`}>{t.n.toLocaleString()}</Typography>
                <Typography variant="body2" fontWeight={700} color="text.secondary">{t.label}</Typography>
              </Paper>
            );
          })}
        </Box>

        {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>{error}</Alert>}

        <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden' }}>
          <Box sx={{ p: 2, pb: 0.5 }}>
            <TextField
              fullWidth size="small" value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder="Search asset number, serial, make, model, configuration (e.g. 16GB), batch, GRN or customer"
              InputProps={{ startAdornment: <InputAdornment position="start"><IconSearch size={18} /></InputAdornment> }}
            />
          </Box>
          <FilterPanel title="Filters" chips={chips} onClearAll={() => { setStatus(''); setGrade(''); setMaterialTypeId(''); setPage(0); }}>
            <FilterGroup label="Asset">
              <FilterSelect label="Material type" width="100%" value={materialTypeId} onChange={pick(setMaterialTypeId)} options={materialTypes.map((m) => ({ value: m.id, label: m.display_name || m.value }))} />
              <FilterSelect label="Grade" width="100%" value={grade} onChange={pick(setGrade)} options={GRADES.map((g) => ({ value: g.value, label: `Grade ${g.value} · ${g.hint}` }))} />
              <FilterSelect label="Status" width="100%" value={status} onChange={pick(setStatus)} options={Object.entries(ASSET_STATUS).map(([value, s]) => ({ value, label: s.label }))} />
            </FilterGroup>
          </FilterPanel>

          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>{HEAD.map((h) => <TableCell key={h} sx={{ fontWeight: 700, fontSize: '0.7rem', textTransform: 'uppercase', color: 'text.secondary' }}>{h}</TableCell>)}</TableRow>
              </TableHead>
              <TableBody>
                {loading && <TableRow><TableCell colSpan={HEAD.length} align="center" sx={{ py: 6 }}><CircularProgress size={28} /></TableCell></TableRow>}
                {!loading && !rows.length && (
                  <TableRow>
                    <TableCell colSpan={HEAD.length} align="center" sx={{ py: 6 }}>
                      <Typography fontWeight={700}>{filtered ? 'No asset matches your search' : 'No assets yet'}</Typography>
                      {!filtered && (
                        <Typography variant="body2" color="text.secondary">
                          Open a batch in <Link component="button" onClick={() => navigate('/erp/warehouse')}>Inventory (Material Tracking)</Link> and press Record asset.
                        </Typography>
                      )}
                    </TableCell>
                  </TableRow>
                )}
                {!loading && rows.map((a) => (
                  <TableRow key={a.id} hover sx={{ cursor: 'pointer' }} onClick={() => navigate(`/erp/assets/${a.id}`)}>
                    <TableCell>
                      <Typography variant="body2" fontWeight={800} sx={{ fontFamily: 'monospace' }}>{a.asset_code}</Typography>
                      <Typography variant="caption" color="text.secondary">{a.item_name}{a.materialType ? ` · ${a.materialType.display_name}` : ''}</Typography>
                    </TableCell>
                    <TableCell>{[a.make, a.model].filter(Boolean).join(' ') || '—'}</TableCell>
                    <TableCell sx={{ fontFamily: 'monospace' }}>{a.serial_number || '—'}</TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap sx={{ maxWidth: 300 }}>
                        {(a.specs || []).slice(0, 3).map((s) => <Chip key={s.label} size="small" variant="outlined" label={`${s.label}: ${s.value}`} />)}
                        {(a.specs || []).length > 3 && <Chip size="small" label={`+${a.specs.length - 3}`} />}
                        {!(a.specs || []).length && '—'}
                      </Stack>
                    </TableCell>
                    <TableCell><GradeChip grade={a.condition_grade} /></TableCell>
                    <TableCell><StatusChip status={a.status} /></TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      {a.batch && <Link component="button" display="block" onClick={() => navigate(`/erp/warehouse/batch/${a.batch.id}`)}>{a.batch.batch_code}</Link>}
                      <Typography variant="caption" color="text.secondary">{a.grn?.grn_number || ''}</Typography>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          <TablePagination
            component="div" count={total} page={page} rowsPerPage={pageSize} rowsPerPageOptions={[10, 25, 50, 100]}
            onPageChange={(_, p) => setPage(p)} onRowsPerPageChange={(e) => { setPageSize(Number(e.target.value)); setPage(0); }}
          />
        </Paper>
        </>)}
      </Box>
    </PageContainer>
  );
};

export default AssetList;
