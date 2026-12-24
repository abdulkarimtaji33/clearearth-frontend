import React, { useEffect, useState } from 'react';
import { Alert, Autocomplete, Box, Chip, Stack, TextField, Typography } from '@mui/material';
import apiService from '../../../services/api';
import { HealthRing, PlateBadge } from './fleetShared';

const plateText = (v) => [v.plate_source, v.plate_code, v.plate_number].filter(Boolean).join(' ');

/**
 * Choose the fleet vehicle for a pickup. Vehicles are ranked for the day: free, papers valid, load fits, the driver's usual
 * vehicle first. A vehicle that cannot be used is still listed with the reason; picking it needs a manager's reason.
 * Renders nothing when the company has no fleet vehicles (or the user cannot see them).
 */
export const PickupVehiclePicker = ({ value, onChange, date, driverId, qty, uom, overrideReason, onOverrideChange, disabled }) => {
  const [list, setList] = useState(null);

  useEffect(() => {
    let alive = true;
    apiService.post('/fleet/trips/suggest', { date, driverId: driverId || undefined, qty: qty || undefined, uom: uom || undefined })
      .then((r) => { if (alive) setList(r.data || []); })
      .catch(() => { if (alive) setList([]); });
    return () => { alive = false; };
  }, [date, driverId, qty, uom]);

  if (!list || !list.length) return null;
  const selected = list.find((s) => s.vehicle.id === Number(value)) || null;
  const blocks = selected ? selected.reasons.filter((r) => r.type === 'block') : [];
  return (
    <Box sx={{ mt: 2 }}>
      <Autocomplete
        options={list} disabled={disabled} value={selected}
        groupBy={(s) => (s.ok ? 'Can be used' : 'Cannot be used (manager override needed)')}
        getOptionLabel={(s) => `${s.vehicle.code} · ${plateText(s.vehicle)}`}
        isOptionEqualToValue={(a, b) => a.vehicle.id === b.vehicle.id}
        onChange={(_, s) => { onChange(s ? s.vehicle.id : null, s); if (!s) onOverrideChange?.(''); }}
        renderOption={(props, s) => (
          <Box component="li" {...props} key={s.vehicle.id} sx={{ display: 'block !important', opacity: s.ok ? 1 : 0.7 }}>
            <Stack direction="row" spacing={1.25} alignItems="center">
              <PlateBadge vehicle={s.vehicle} size="sm" />
              <Typography variant="body2" fontWeight={700} sx={{ flex: 1 }}>{s.vehicle.code}{s.vehicle.make ? ` · ${s.vehicle.make} ${s.vehicle.model || ''}` : ''}</Typography>
              <HealthRing health={s.health} size={28} />
            </Stack>
            {s.reasons.length > 0 && (
              <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap sx={{ mt: 0.5 }}>
                {s.reasons.map((r, i) => <Chip key={i} size="small" variant="outlined" color={r.type === 'block' ? 'error' : r.type === 'warn' ? 'warning' : r.type === 'good' ? 'success' : 'default'} label={r.text} />)}
              </Stack>
            )}
          </Box>
        )}
        renderInput={(p) => <TextField {...p} size="small" label="Vehicle (optional)" helperText="Best match first. Leave empty if no fleet vehicle is used." />}
      />
      {selected && !blocks.length && selected.reasons.some((r) => r.type === 'warn') && (
        <Alert severity="warning" sx={{ mt: 1, borderRadius: 2, py: 0 }}>{selected.reasons.filter((r) => r.type === 'warn').map((r) => r.text).join('. ')}</Alert>
      )}
      {blocks.length > 0 && (
        <Box sx={{ mt: 1 }}>
          <Alert severity="error" sx={{ borderRadius: 2, py: 0 }}>{blocks.map((r) => r.text).join('. ')}</Alert>
          <TextField size="small" fullWidth sx={{ mt: 1 }} label="Manager override reason" value={overrideReason || ''} onChange={(e) => onOverrideChange?.(e.target.value)} helperText="Required to use this vehicle anyway. It is recorded in the vehicle history." />
        </Box>
      )}
    </Box>
  );
};

/**
 * The vehicle number field of an outbound: type any number (a buyer's truck) or pick one of your own fleet vehicles,
 * which also links the dispatch to that vehicle's trip history.
 */
export const VehicleNoField = ({ value, vehicleId, onChange, required, disabled }) => {
  const [vehicles, setVehicles] = useState([]);
  useEffect(() => { apiService.get('/fleet/vehicles/options').then((r) => setVehicles(r.data || [])).catch(() => {}); }, []);
  const current = vehicles.find((v) => v.id === Number(vehicleId)) || null;
  return (
    <Autocomplete
      freeSolo disabled={disabled} options={vehicles}
      value={current || value || ''}
      inputValue={value || ''}
      getOptionLabel={(o) => (typeof o === 'string' ? o : plateText(o))}
      filterOptions={(opts, st) => opts.filter((o) => `${plateText(o)} ${o.code} ${o.make || ''} ${o.model || ''}`.toLowerCase().includes(st.inputValue.toLowerCase()))}
      onInputChange={(_, text, reason) => { if (reason === 'input' || reason === 'clear') onChange({ vehicleNo: text, vehicleId: null }); }}
      onChange={(_, o) => { if (o && typeof o !== 'string') onChange({ vehicleNo: plateText(o), vehicleId: o.id }); }}
      renderOption={(props, o) => (
        <Box component="li" {...props} key={o.id} sx={{ display: 'flex', gap: 1.25, alignItems: 'center' }}>
          <PlateBadge vehicle={o} size="sm" />
          <Typography variant="body2" fontWeight={700}>{o.code}{o.make ? ` · ${o.make} ${o.model || ''}` : ''}</Typography>
        </Box>
      )}
      renderInput={(p) => <TextField {...p} label="Vehicle no" required={required} helperText={current ? `Fleet vehicle ${current.code}` : vehicles.length ? 'Type a number or pick one of your fleet vehicles' : undefined} />}
    />
  );
};
