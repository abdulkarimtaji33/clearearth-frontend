import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert, Avatar, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Divider, Grid, Link, Paper, Stack, TextField, Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { IconId, IconPhone, IconRoute, IconTruck } from '@tabler/icons-react';
import { useNavigate } from 'react-router';
import PageContainer from '../../../components/container/PageContainer';
import apiService from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import { FilePick, PageHeader, PlateBadge, StatusChip, TRIP_STATUS, errText, fmtDate, fmtDateTime, fmtKm, fmtNum, personName, toFormData } from './fleetShared';

const LIC = { expired: ['Licence expired', 'error'], soon: ['Licence expiring', 'warning'], ok: ['Licence valid', 'success'], none: ['No licence recorded', 'default'] };

const initials = (u) => `${(u.first_name || '?')[0]}${(u.last_name || '')[0] || ''}`.toUpperCase();

const DriverDialog = ({ userId, onClose, onSaved }) => {
  const { hasPermission } = useAuth();
  const navigate = useNavigate();
  const [d, setD] = useState(null);
  const [f, setF] = useState({});
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!userId) { setD(null); return; }
    setError(''); setFile(null);
    apiService.get(`/fleet/drivers/${userId}`).then((r) => {
      setD(r.data);
      setF({ licenseNo: r.data.licence.number || '', licenseClass: r.data.licence.class || '', licenseExpiry: r.data.licence.expiry || '', emergencyContactName: r.data.emergencyContact.name || '', emergencyContactPhone: r.data.emergencyContact.phone || '', notes: r.data.notes || '' });
    }).catch((e) => setError(errText(e)));
  }, [userId]);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const canEdit = hasPermission('fleet.update');
  const save = async () => {
    setBusy(true); setError('');
    try { await apiService.put(`/fleet/drivers/${userId}`, toFormData(f, 'licence', file)); onSaved(); } catch (e) { setError(errText(e, 'Could not save')); } finally { setBusy(false); }
  };
  const [lic, licColor] = LIC[d?.licence?.state] || LIC.none;
  return (
    <Dialog open={Boolean(userId)} onClose={() => !busy && onClose()} maxWidth="md" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
      <DialogTitle sx={{ fontWeight: 800 }}>{d ? personName(d) : 'Driver'}</DialogTitle>
      <DialogContent dividers>
        {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>{error}</Alert>}
        {!d ? <Box sx={{ py: 5, textAlign: 'center' }}><CircularProgress size={28} /></Box> : (
          <Grid container spacing={3}>
            <Grid size={{ xs: 12, md: 6 }}>
              <Stack direction="row" spacing={1} alignItems="center" mb={1.5}><Chip size="small" color={licColor} label={lic} sx={{ fontWeight: 700 }} />{d.phone && <Typography variant="body2" color="text.secondary">{d.phone}</Typography>}</Stack>
              <Stack spacing={1.5}>
                <TextField size="small" fullWidth label="Licence number" value={f.licenseNo} onChange={set('licenseNo')} disabled={!canEdit} />
                <Stack direction="row" spacing={1.5}>
                  <TextField size="small" fullWidth label="Class" value={f.licenseClass} onChange={set('licenseClass')} disabled={!canEdit} />
                  <TextField size="small" fullWidth type="date" label="Expires" value={f.licenseExpiry} onChange={set('licenseExpiry')} InputLabelProps={{ shrink: true }} disabled={!canEdit} />
                </Stack>
                {canEdit && <FilePick label="Attach the licence copy" file={file} onChange={setFile} existingName={d.licence.fileUrl ? 'Licence on file' : ''} />}
                {d.licence.fileUrl && <Link href={d.licence.fileUrl} target="_blank" rel="noreferrer" variant="body2">Open the licence copy</Link>}
                <Stack direction="row" spacing={1.5}>
                  <TextField size="small" fullWidth label="Emergency contact" value={f.emergencyContactName} onChange={set('emergencyContactName')} disabled={!canEdit} />
                  <TextField size="small" fullWidth label="Phone" value={f.emergencyContactPhone} onChange={set('emergencyContactPhone')} disabled={!canEdit} />
                </Stack>
                <TextField size="small" fullWidth multiline minRows={2} label="Notes" value={f.notes} onChange={set('notes')} disabled={!canEdit} />
              </Stack>
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <Typography variant="subtitle2" fontWeight={800} mb={1}>Usual vehicles</Typography>
              {!d.usualVehicles.length ? <Typography variant="body2" color="text.secondary" mb={2}>None set. Choose a usual driver on the vehicle.</Typography> : (
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap mb={2}>{d.usualVehicles.map((v) => <Chip key={v.id} icon={<IconTruck size={15} />} label={`${v.code} · ${v.plate_number}`} onClick={() => navigate(`/erp/fleet/vehicles/${v.id}`)} />)}</Stack>
              )}
              <Typography variant="subtitle2" fontWeight={800} mb={1}>Recent trips</Typography>
              {!d.trips.length ? <Typography variant="body2" color="text.secondary" mb={2}>No trips yet.</Typography> : d.trips.slice(0, 6).map((t) => (
                <Stack key={t.id} direction="row" spacing={1} alignItems="center" sx={{ py: 0.6, borderBottom: '1px solid', borderColor: 'divider' }}>
                  <Box sx={{ flex: 1, minWidth: 0 }}><Typography variant="body2" fontWeight={700} noWrap>{t.title || 'Trip'}</Typography><Typography variant="caption" color="text.secondary">{t.vehicle?.code} · {fmtDateTime(t.actual_start || t.planned_start)}{t.distance_km != null ? ` · ${fmtKm(t.distance_km)}` : ''}</Typography></Box>
                  <StatusChip map={TRIP_STATUS} status={t.status} />
                </Stack>
              ))}
              <Divider sx={{ my: 1.5 }} />
              <Typography variant="subtitle2" fontWeight={800} mb={1}>Recent fuel</Typography>
              {!d.fuel.length ? <Typography variant="body2" color="text.secondary">No fills recorded for this driver.</Typography> : d.fuel.slice(0, 5).map((x) => (
                <Typography key={x.id} variant="body2" sx={{ py: 0.3 }}>{fmtDate(x.fuel_date)} · {x.vehicle?.code} · {fmtNum(x.litres, 1)} L</Typography>
              ))}
            </Grid>
          </Grid>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} disabled={busy}>Close</Button>
        {canEdit && d && <Button variant="contained" onClick={save} disabled={busy} sx={{ borderRadius: 2, fontWeight: 700 }}>Save</Button>}
      </DialogActions>
    </Dialog>
  );
};

const FleetDrivers = () => {
  const theme = useTheme();
  const navigate = useNavigate();
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(null);
  const load = useCallback(() => { apiService.get('/fleet/drivers').then((r) => setRows(r.data || [])).catch((e) => setError(errText(e, 'Could not load drivers'))); }, []);
  useEffect(() => { load(); }, [load]);
  return (
    <PageContainer title="Drivers">
      <Box sx={{ pb: 4 }}>
        <PageHeader title="Drivers" subtitle="Licences, the vehicle each driver usually takes, and what they did in the last 30 days." />
        {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>{error}</Alert>}
        {!rows ? <Box sx={{ py: 8, textAlign: 'center' }}><CircularProgress size={28} /></Box> : !rows.length ? (
          <Paper variant="outlined" sx={{ borderRadius: 3, p: 6, textAlign: 'center' }}><IconId size={40} stroke={1.4} /><Typography fontWeight={800} mt={1}>No drivers yet</Typography><Typography variant="body2" color="text.secondary">Users with the Driver role appear here, and so does anyone you set as a vehicle's usual driver.</Typography></Paper>
        ) : (
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)', xl: 'repeat(3, 1fr)' } }}>
            {rows.map((u) => {
              const [lic, licColor] = LIC[u.licence.state] || LIC.none;
              const tone = theme.palette[licColor === 'default' ? 'grey' : licColor].main;
              return (
                <Paper key={u.id} variant="outlined" onClick={() => setOpen(u.id)} role="button" sx={{ p: 2, borderRadius: 3, cursor: 'pointer', borderTop: `3px solid ${tone}`, transition: 'box-shadow .15s', '&:hover': { boxShadow: 4 } }}>
                  <Stack direction="row" spacing={1.5} alignItems="center">
                    <Avatar sx={{ bgcolor: alpha(theme.palette.primary.main, 0.12), color: 'primary.main', fontWeight: 800 }}>{initials(u)}</Avatar>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography fontWeight={800} noWrap>{personName(u)}</Typography>
                      {u.phone && <Typography variant="caption" color="text.secondary" display="flex" alignItems="center" gap={0.5}><IconPhone size={13} />{u.phone}</Typography>}
                    </Box>
                    {u.onTrip && <Chip size="small" color="info" icon={<IconRoute size={14} />} label="On a trip" sx={{ fontWeight: 700 }} />}
                  </Stack>
                  <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mt: 1.5 }}>
                    <Chip size="small" color={licColor} variant={u.licence.state === 'ok' ? 'outlined' : 'filled'} label={`${lic}${u.licence.expiry ? ` · ${fmtDate(u.licence.expiry)}` : ''}`} sx={{ fontWeight: 700 }} />
                  </Stack>
                  <Box sx={{ mt: 1.5, minHeight: 28 }}>
                    {u.onTrip?.vehicle ? <Stack direction="row" spacing={1} alignItems="center"><PlateBadge vehicle={u.onTrip.vehicle} size="sm" /><Typography variant="caption" color="text.secondary" noWrap>{u.onTrip.title}</Typography></Stack>
                      : u.usualVehicles.length ? <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>{u.usualVehicles.slice(0, 2).map((v) => <PlateBadge key={v.id} vehicle={v} size="sm" />)}</Stack>
                        : <Typography variant="caption" color="text.secondary">No usual vehicle</Typography>}
                  </Box>
                  <Stack direction="row" justifyContent="space-between" sx={{ mt: 1.5, pt: 1.25, borderTop: '1px solid', borderColor: 'divider' }}>
                    {[['Trips', u.last30.trips], ['Km', fmtNum(u.last30.km)], ['Fills', u.last30.fills], ['Litres', fmtNum(u.last30.litres)]].map(([l, v]) => (
                      <Box key={l} sx={{ textAlign: 'center', flex: 1 }}><Typography fontWeight={800}>{v}</Typography><Typography variant="caption" color="text.secondary">{l}</Typography></Box>
                    ))}
                  </Stack>
                </Paper>
              );
            })}
          </Box>
        )}
        <Typography variant="caption" color="text.secondary" display="block" mt={2}>Last 30 days. {rows?.length ? <Link component="button" onClick={() => navigate('/erp/fleet/trips')} sx={{ verticalAlign: 'baseline' }}>See all trips</Link> : null}</Typography>
      </Box>
      <DriverDialog userId={open} onClose={() => setOpen(null)} onSaved={() => { setOpen(null); load(); }} />
    </PageContainer>
  );
};

export default FleetDrivers;
