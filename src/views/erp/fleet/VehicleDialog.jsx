import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert, Autocomplete, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Grid, MenuItem, TextField,
  ToggleButton, ToggleButtonGroup, Typography,
} from '@mui/material';
import apiService from '../../../services/api';
import { FilePick, errText, personName, useFleetMeta } from './fleetShared';

const EMIRATES = ['Dubai', 'Abu Dhabi', 'Sharjah', 'Ajman', 'Umm Al Quwain', 'Ras Al Khaimah', 'Fujairah'];

const empty = {
  plateSource: 'Dubai', plateCode: '', plateNumber: '', make: '', model: '', year: '', color: '', vin: '', engineNo: '',
  vehicleType: '', fuelType: '', ownership: 'owned', lessor: '', leaseEnd: '', capacityKg: '', capacityCbm: '', tankLitres: '',
  odometer: '', baseFacilityId: '', defaultDriverId: '', purchaseDate: '', purchasePrice: '', notes: '',
};

const fromVehicle = (v) => ({
  plateSource: v.plate_source || '', plateCode: v.plate_code || '', plateNumber: v.plate_number || '', make: v.make || '', model: v.model || '',
  year: v.year ?? '', color: v.color || '', vin: v.vin || '', engineNo: v.engine_no || '', vehicleType: v.vehicle_type || '', fuelType: v.fuel_type || '',
  ownership: v.ownership || 'owned', lessor: v.lessor || '', leaseEnd: v.lease_end || '', capacityKg: v.capacity_kg ?? '', capacityCbm: v.capacity_cbm ?? '',
  tankLitres: v.tank_litres ?? '', odometer: v.odometer ?? '', baseFacilityId: v.base_facility_id || '', defaultDriverId: v.default_driver_id || '',
  purchaseDate: v.purchase_date || '', purchasePrice: v.purchase_price ?? '', notes: v.notes || '',
});

const Heading = ({ children }) => (
  <Typography variant="caption" fontWeight={800} color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 0.6, display: 'block', mt: 1, mb: 1.25 }}>{children}</Typography>
);

/** Add or edit a vehicle. `vehicle` is the full profile when editing. */
const VehicleDialog = ({ open, vehicle, onClose, onSaved }) => {
  const meta = useFleetMeta();
  const editing = Boolean(vehicle?.id);
  const [f, setF] = useState(empty);
  const [photo, setPhoto] = useState(null);
  const [drivers, setDrivers] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setF(editing ? fromVehicle(vehicle) : empty);
    setPhoto(null);
    setError('');
    apiService.get('/fleet/drivers').then((r) => setDrivers(r.data || [])).catch(() => {});
  }, [open, vehicle, editing]);

  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const lookups = meta?.lookups || {};
  const types = useMemo(() => (lookups.vehicle_type || []).map((x) => x.name), [lookups]);
  const fuels = useMemo(() => (lookups.fuel_type || []).map((x) => x.name), [lookups]);

  const save = async () => {
    if (!f.plateNumber.trim()) { setError('Enter the plate number'); return; }
    setBusy(true);
    setError('');
    try {
      const body = { ...f };
      Object.keys(body).forEach((k) => { if (body[k] === '') body[k] = null; });
      if (!meta?.showMoney) delete body.purchasePrice;
      if (editing) delete body.odometer;
      const res = editing ? await apiService.put(`/fleet/vehicles/${vehicle.id}`, body) : await apiService.post('/fleet/vehicles', body);
      let saved = res.data;
      if (photo) {
        const fd = new FormData();
        fd.append('photo', photo);
        const p = await apiService.post(`/fleet/vehicles/${saved.id}/photo`, fd);
        saved = p.data || saved;
      }
      onSaved(saved);
    } catch (e) {
      setError(errText(e, 'Could not save the vehicle'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onClose={() => !busy && onClose()} maxWidth="md" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
      <DialogTitle sx={{ fontWeight: 800 }}>{editing ? `Edit ${vehicle.code}` : 'Add a vehicle'}</DialogTitle>
      <DialogContent dividers>
        {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }} onClose={() => setError('')}>{error}</Alert>}

        <Heading>Number plate</Heading>
        <Grid container spacing={1.5}>
          <Grid size={{ xs: 12, sm: 4 }}>
            <Autocomplete freeSolo options={EMIRATES} value={f.plateSource} onInputChange={(_, v) => setF((p) => ({ ...p, plateSource: v }))} renderInput={(p) => <TextField {...p} label="Emirate / source" size="small" />} />
          </Grid>
          <Grid size={{ xs: 5, sm: 3 }}><TextField label="Plate code" size="small" fullWidth value={f.plateCode} onChange={set('plateCode')} placeholder="A" /></Grid>
          <Grid size={{ xs: 7, sm: 5 }}><TextField label="Plate number" size="small" fullWidth required value={f.plateNumber} onChange={set('plateNumber')} placeholder="12345" autoFocus={!editing} /></Grid>
        </Grid>

        <Heading>Vehicle</Heading>
        <Grid container spacing={1.5}>
          <Grid size={{ xs: 12, sm: 4 }}><TextField label="Make" size="small" fullWidth value={f.make} onChange={set('make')} placeholder="Isuzu" /></Grid>
          <Grid size={{ xs: 12, sm: 4 }}><TextField label="Model" size="small" fullWidth value={f.model} onChange={set('model')} placeholder="NPR" /></Grid>
          <Grid size={{ xs: 6, sm: 2 }}><TextField label="Year" size="small" fullWidth value={f.year} onChange={set('year')} inputProps={{ inputMode: 'numeric' }} /></Grid>
          <Grid size={{ xs: 6, sm: 2 }}><TextField label="Colour" size="small" fullWidth value={f.color} onChange={set('color')} /></Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <TextField select label="Vehicle type" size="small" fullWidth value={f.vehicleType} onChange={set('vehicleType')}>
              <MenuItem value="">—</MenuItem>
              {types.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
              {f.vehicleType && !types.includes(f.vehicleType) && <MenuItem value={f.vehicleType}>{f.vehicleType}</MenuItem>}
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <TextField select label="Fuel type" size="small" fullWidth value={f.fuelType} onChange={set('fuelType')}>
              <MenuItem value="">—</MenuItem>
              {fuels.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
              {f.fuelType && !fuels.includes(f.fuelType) && <MenuItem value={f.fuelType}>{f.fuelType}</MenuItem>}
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}><TextField label={editing ? 'Odometer (km)' : 'Current odometer (km)'} size="small" fullWidth value={f.odometer} onChange={set('odometer')} disabled={editing} helperText={editing ? 'Updated by trips, fuel and services' : undefined} /></Grid>
          <Grid size={{ xs: 12, sm: 6 }}><TextField label="Chassis / VIN" size="small" fullWidth value={f.vin} onChange={set('vin')} /></Grid>
          <Grid size={{ xs: 12, sm: 6 }}><TextField label="Engine number" size="small" fullWidth value={f.engineNo} onChange={set('engineNo')} /></Grid>
        </Grid>

        <Heading>Capacity</Heading>
        <Grid container spacing={1.5}>
          <Grid size={{ xs: 12, sm: 4 }}><TextField label="Load capacity (kg)" size="small" fullWidth value={f.capacityKg} onChange={set('capacityKg')} helperText="Used to suggest the right vehicle for a pickup" /></Grid>
          <Grid size={{ xs: 12, sm: 4 }}><TextField label="Volume (m³)" size="small" fullWidth value={f.capacityCbm} onChange={set('capacityCbm')} /></Grid>
          <Grid size={{ xs: 12, sm: 4 }}><TextField label="Fuel tank (litres)" size="small" fullWidth value={f.tankLitres} onChange={set('tankLitres')} helperText="Used to spot impossible fills" /></Grid>
        </Grid>

        <Heading>Ownership</Heading>
        <ToggleButtonGroup size="small" exclusive value={f.ownership} onChange={(_, v) => v && setF((p) => ({ ...p, ownership: v }))} sx={{ mb: 1.5 }}>
          <ToggleButton value="owned" sx={{ px: 2, textTransform: 'none', fontWeight: 600 }}>Owned</ToggleButton>
          <ToggleButton value="leased" sx={{ px: 2, textTransform: 'none', fontWeight: 600 }}>Leased</ToggleButton>
          <ToggleButton value="rented" sx={{ px: 2, textTransform: 'none', fontWeight: 600 }}>Rented</ToggleButton>
        </ToggleButtonGroup>
        <Grid container spacing={1.5}>
          {f.ownership !== 'owned' ? (
            <>
              <Grid size={{ xs: 12, sm: 6 }}><TextField label="Lessor / rental company" size="small" fullWidth value={f.lessor} onChange={set('lessor')} /></Grid>
              <Grid size={{ xs: 12, sm: 6 }}><TextField label="Lease / rental ends" type="date" size="small" fullWidth value={f.leaseEnd} onChange={set('leaseEnd')} InputLabelProps={{ shrink: true }} helperText="You are reminded 60 days before" /></Grid>
            </>
          ) : (
            <>
              <Grid size={{ xs: 12, sm: 6 }}><TextField label="Purchase date" type="date" size="small" fullWidth value={f.purchaseDate} onChange={set('purchaseDate')} InputLabelProps={{ shrink: true }} /></Grid>
              {meta?.showMoney && <Grid size={{ xs: 12, sm: 6 }}><TextField label="Purchase price" size="small" fullWidth value={f.purchasePrice} onChange={set('purchasePrice')} /></Grid>}
            </>
          )}
        </Grid>

        <Heading>Base and driver</Heading>
        <Grid container spacing={1.5}>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField select label="Parked at" size="small" fullWidth value={f.baseFacilityId} onChange={set('baseFacilityId')}>
              <MenuItem value="">—</MenuItem>
              {(meta?.facilities || []).map((x) => <MenuItem key={x.id} value={x.id}>{x.name}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <Autocomplete
              options={drivers} value={drivers.find((d) => d.id === Number(f.defaultDriverId)) || null}
              getOptionLabel={(d) => personName(d)} isOptionEqualToValue={(a, b) => a.id === b.id}
              onChange={(_, d) => setF((p) => ({ ...p, defaultDriverId: d ? d.id : '' }))}
              renderInput={(p) => <TextField {...p} label="Usual driver" size="small" helperText="Offered first when this driver is assigned a pickup" />}
            />
          </Grid>
          <Grid size={12}><TextField label="Notes" size="small" fullWidth multiline minRows={2} value={f.notes} onChange={set('notes')} /></Grid>
          <Grid size={12}><Box><FilePick label="Add a photo of the vehicle" accept="image/*" file={photo} onChange={setPhoto} existingName={editing && vehicle.photo_url ? 'Current photo' : ''} /></Box></Grid>
        </Grid>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} disabled={busy}>Cancel</Button>
        <Button variant="contained" onClick={save} disabled={busy} startIcon={busy ? <CircularProgress size={16} color="inherit" /> : null} sx={{ borderRadius: 2, fontWeight: 700 }}>{editing ? 'Save changes' : 'Add vehicle'}</Button>
      </DialogActions>
    </Dialog>
  );
};

export default VehicleDialog;
