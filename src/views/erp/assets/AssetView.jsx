import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert, Box, Button, CircularProgress, Dialog, Grid, IconButton, Link, Menu, MenuItem, Paper, Stack, Table, TableBody, TableCell, TableRow,
  Typography,
} from '@mui/material';
import { IconArrowLeft, IconChevronDown, IconPencil, IconPrinter, IconTrash } from '@tabler/icons-react';
import { useNavigate, useParams } from 'react-router';
import PageContainer from '../../../components/container/PageContainer';
import apiService from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import AssetForm from './AssetForm';
import SellAssetDialog from './SellAssetDialog';
import { ASSET_STATUS, GradeChip, NOT_FOR_SALE, StatusChip } from './assetShared';

const when = (v) => (v ? new Date(v).toLocaleString() : '—');
const nameOf = (u) => [u?.first_name, u?.last_name].filter(Boolean).join(' ') || 'System';

const Card = ({ title, children }) => (
  <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3, mb: 2.5 }}>
    <Typography variant="subtitle2" fontWeight={800} mb={1.5}>{title}</Typography>
    {children}
  </Paper>
);

const AssetView = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const canEdit = hasPermission('assets.update');
  const canSell = hasPermission('outbound.update');
  const [selling, setSelling] = useState(false);
  const [a, setA] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [menu, setMenu] = useState(null);
  const [zoom, setZoom] = useState('');
  const [qrUrl, setQrUrl] = useState('');

  const load = useCallback(async () => {
    try {
      setError('');
      const res = await apiService.get(`/assets/${id}`);
      setA(res.data);
    } catch (e) {
      setError(e.message || 'Could not load this asset');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  // The label image needs the login token, so it is fetched and shown from a blob.
  useEffect(() => {
    let url = '';
    let alive = true;
    fetch(`${apiService.baseURL}/assets/${id}/qr?base=${encodeURIComponent(window.location.origin)}`, { headers: { Authorization: `Bearer ${apiService.getAuthToken()}` } })
      .then((r) => (r.ok ? r.blob() : null))
      .then((blob) => { if (blob && alive) { url = URL.createObjectURL(blob); setQrUrl(url); } })
      .catch(() => {});
    return () => { alive = false; if (url) URL.revokeObjectURL(url); };
  }, [id]);

  const run = async (fn) => {
    try {
      setError('');
      const res = await fn();
      if (res?.data) setA(res.data);
    } catch (e) {
      setError(e.message || 'Could not save');
    }
  };

  const printLabel = () => {
    const w = window.open('', '_blank', 'width=420,height=520');
    if (!w) return;
    const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
    w.document.write(`<html><head><title>${esc(a.asset_code)}</title></head><body style="font-family:Arial;text-align:center;padding:16px">
      <img src="${qrUrl}" style="width:240px;height:240px"/><div style="font-size:22px;font-weight:700;margin-top:6px">${esc(a.asset_code)}</div>
      <div style="font-size:14px">${esc([a.make, a.model].filter(Boolean).join(' ') || a.item_name)}</div>
      <div style="font-size:13px;color:#555">${a.serial_number ? `S/N ${esc(a.serial_number)}` : ''}</div>
      <script>window.onload=function(){window.print()}</script></body></html>`);
    w.document.close();
  };

  if (loading) return <PageContainer title="Asset"><Box display="flex" justifyContent="center" py={10}><CircularProgress /></Box></PageContainer>;
  if (!a) return <PageContainer title="Asset"><Alert severity="error">{error || 'Not found'}</Alert></PageContainer>;

  const details = [
    ['Item', a.item_name],
    ['Material type', a.materialType?.display_name],
    ['Make', a.make],
    ['Model', a.model],
    ['Serial number', a.serial_number],
    ['Storage facility', a.location],
    ['Customer', a.batch?.customer_name],
    ['Recorded', when(a.created_at)],
  ];

  return (
    <PageContainer title={a.asset_code}>
      <Box sx={{ maxWidth: 1100, mx: 'auto', pb: 4 }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={2} mb={2.5}>
          <Stack direction="row" alignItems="center" spacing={1.5}>
            <Button variant="outlined" startIcon={<IconArrowLeft size={18} />} onClick={() => navigate('/erp/assets')} sx={{ borderRadius: 2 }}>Back</Button>
            <Box>
              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                <Typography variant="h4" fontWeight={800} sx={{ fontFamily: 'monospace' }}>{a.asset_code}</Typography>
                <StatusChip status={a.status} size="medium" />
                <GradeChip grade={a.condition_grade} />
              </Stack>
              <Typography variant="body2" color="text.secondary">
                {a.batch ? <>From <Link component="button" onClick={() => navigate(`/erp/warehouse/batch/${a.batch.id}`)}>{a.batch.batch_code}</Link></> : null}
                {a.grn ? <> · <Link component="button" onClick={() => navigate(`/erp/grn/view/${a.grn.id}`)}>{a.grn.grn_number}</Link></> : null}
              </Typography>
            </Box>
          </Stack>
          {canEdit && (
            <Stack direction="row" spacing={1}>
              <Button variant="outlined" endIcon={<IconChevronDown size={16} />} onClick={(e) => setMenu(e.currentTarget)} sx={{ borderRadius: 2 }}>Change status</Button>
              <Button variant="contained" startIcon={<IconPencil size={16} />} onClick={() => setEditing(true)} sx={{ borderRadius: 2 }}>Edit</Button>
              <Menu anchorEl={menu} open={Boolean(menu)} onClose={() => setMenu(null)}>
                {Object.entries(ASSET_STATUS).filter(([key]) => key !== a.status && (key !== 'sold' || canSell)).map(([key, s]) => {
                  const blocked = key === 'sold' && (!a.condition_grade || NOT_FOR_SALE.includes(a.condition_grade));
                  return (
                    <MenuItem key={key} disabled={blocked} onClick={() => { setMenu(null); if (key === 'sold') setSelling(true); else run(() => apiService.post(`/assets/${id}/status`, { status: key })); }}>
                      Mark as {s.label.toLowerCase()}{blocked ? (a.condition_grade ? ' (Grade D is not for sale)' : ' (set the grade first)') : ''}
                    </MenuItem>
                  );
                })}
              </Menu>
            </Stack>
          )}
        </Stack>

        {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }} onClose={() => setError('')}>{error}</Alert>}

        <Grid container spacing={2.5}>
          <Grid size={{ xs: 12, md: 8 }}>
            <Card title="Details">
              <Grid container spacing={2}>
                {details.map(([k, v]) => (
                  <Grid key={k} size={{ xs: 6, sm: 3 }}>
                    <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ textTransform: 'uppercase', letterSpacing: 0.4 }}>{k}</Typography>
                    <Typography variant="body2" fontWeight={700} sx={{ wordBreak: 'break-word' }}>{v || '—'}</Typography>
                  </Grid>
                ))}
              </Grid>
            </Card>
            {a.status === 'sold' && (
              <Card title="Sale">
                <Grid container spacing={2}>
                  {[['Buyer', a.buyer?.company_name], ['Price', a.sale_price != null ? `${a.sale_currency || 'AED'} ${Number(a.sale_price).toLocaleString('en-US', { minimumFractionDigits: 2 })}` : null], ['Sold on', a.sold_at ? new Date(a.sold_at).toLocaleDateString() : null], ['Gatepass', a.outbound?.gatepass_number], ['Outbound', a.outbound?.outbound_number]].map(([k, v]) => (
                    <Grid key={k} size={{ xs: 6, sm: 3 }}>
                      <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ textTransform: 'uppercase', letterSpacing: 0.4 }}>{k}</Typography>
                      <Typography variant="body2" fontWeight={700}>{v || '—'}</Typography>
                    </Grid>
                  ))}
                </Grid>
              </Card>
            )}
            <Card title="Configuration">
              {a.specs?.length ? (
                <Table size="small">
                  <TableBody>
                    {a.specs.map((s) => (
                      <TableRow key={s.label}>
                        <TableCell sx={{ width: 200, color: 'text.secondary', fontWeight: 700 }}>{s.label}</TableCell>
                        <TableCell sx={{ fontWeight: 600, wordBreak: 'break-word' }}>{s.value}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : <Typography variant="body2" color="text.disabled">No configuration recorded</Typography>}
            </Card>
            {a.notes && <Card title="Notes"><Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>{a.notes}</Typography></Card>}
            <Card title="History">
              <Stack spacing={1.25}>
                {(a.events || []).map((e) => (
                  <Box key={e.id} sx={{ borderLeft: '3px solid', borderColor: 'primary.main', pl: 1.5 }}>
                    <Typography variant="body2" fontWeight={700}>{e.notes || e.action}</Typography>
                    <Typography variant="caption" color="text.secondary">{nameOf(e.user)} · {when(e.created_at)}</Typography>
                  </Box>
                ))}
              </Stack>
            </Card>
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <Card title={`Photos (${a.photos?.length || 0})`}>
              {a.photos?.length ? (
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 1 }}>
                  {a.photos.map((p) => (
                    <Box key={p.id} sx={{ position: 'relative' }}>
                      <Box component="img" src={p.image_url} alt={p.original_name || a.asset_code} onClick={() => setZoom(p.image_url)} sx={{ width: '100%', aspectRatio: '1', objectFit: 'cover', borderRadius: 2, cursor: 'zoom-in', display: 'block' }} />
                      {canEdit && (
                        <IconButton
                          size="small" aria-label="Delete photo" onClick={() => { if (window.confirm('Delete this photo?')) run(() => apiService.delete(`/assets/${id}/photos/${p.id}`)); }}
                          sx={{ position: 'absolute', top: 4, right: 4, bgcolor: 'background.paper', '&:hover': { bgcolor: 'background.paper' } }}
                        >
                          <IconTrash size={14} />
                        </IconButton>
                      )}
                    </Box>
                  ))}
                </Box>
              ) : <Typography variant="body2" color="text.disabled">No photos. Use Edit to add some.</Typography>}
            </Card>
            <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3, textAlign: 'center' }}>
              <Typography variant="subtitle2" fontWeight={800} mb={1.5}>Label</Typography>
              {qrUrl ? <img src={qrUrl} alt={`QR ${a.asset_code}`} style={{ width: 180, height: 180 }} /> : <CircularProgress size={26} />}
              <Typography fontWeight={800} sx={{ fontFamily: 'monospace', my: 1 }}>{a.asset_code}</Typography>
              <Button variant="outlined" size="small" startIcon={<IconPrinter size={16} />} onClick={printLabel} disabled={!qrUrl} sx={{ borderRadius: 2 }}>Print label</Button>
            </Paper>
          </Grid>
        </Grid>
      </Box>

      <SellAssetDialog open={selling} asset={a} onClose={() => setSelling(false)} onSold={(next) => { setA(next); setSelling(false); }} />
      <AssetForm open={editing} asset={a} onClose={() => setEditing(false)} onSaved={setA} />
      <Dialog open={Boolean(zoom)} onClose={() => setZoom('')} maxWidth="lg">
        <Box component="img" src={zoom} alt="" sx={{ maxWidth: '100%', maxHeight: '85vh', display: 'block' }} />
      </Dialog>
    </PageContainer>
  );
};

export default AssetView;
