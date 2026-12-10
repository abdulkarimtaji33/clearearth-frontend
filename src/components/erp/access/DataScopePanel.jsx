import React, { useEffect, useState } from 'react';
import { Autocomplete, Box, Card, CardContent, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography, Alert } from '@mui/material';
import apiService from '../../../services/api';
import { IconUser, IconUsersGroup, IconWorld } from '@tabler/icons-react';

const SCOPE_META = {
  own: { label: 'Only their own', hint: 'Records they created or are assigned to', icon: <IconUser size={16} /> },
  team: { label: 'Their team', hint: 'Themselves and their direct reports', icon: <IconUsersGroup size={16} /> },
  all: { label: 'Everything', hint: 'All records in the company', icon: <IconWorld size={16} /> },
};

/** "Limit to these material types": empty = all material types. The stored value is "all" or "6,7". */
const MaterialTypesPicker = ({ value, onChange, readOnly, types }) => {
  const ids = !value || value === 'all' ? [] : String(value).split(',').map(Number);
  const selected = types.filter((t) => ids.includes(t.id));
  return (
    <Autocomplete
      multiple
      size="small"
      disabled={readOnly}
      options={types}
      value={selected}
      onChange={(_, list) => onChange(list.length ? list.map((t) => t.id).sort((a, b) => a - b).join(',') : 'all')}
      getOptionLabel={(t) => t.display_name || t.value}
      isOptionEqualToValue={(a, b) => a.id === b.id}
      noOptionsText="No match"
      sx={{ minWidth: { xs: 260, md: 380 } }}
      renderInput={(params) => <TextField {...params} label="Material types" placeholder={selected.length ? '' : 'All material types'} />}
    />
  );
};

/** Per-module data scope selector (own / team / all). */
const DataScopePanel = ({ catalog, scopes, onChange, readOnly = false }) => {
  const defs = catalog?.dataScopes || [];
  const [types, setTypes] = useState([]);
  useEffect(() => {
    if (!defs.some((d) => d.kind === 'material_types')) return;
    apiService.getMaterialTypes().then((r) => setTypes(Array.isArray(r?.data) ? r.data : [])).catch(() => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalog]);
  return (
    <Box>
      <Alert severity="info" icon={false} sx={{ mb: 2 }}>
        Data scope controls <b>which records</b> a role can see and act on — separate from <b>what actions</b> they can take in the Permissions tab.
      </Alert>
      <Stack spacing={2}>
        {defs.map((def) => {
          const value = scopes?.[def.key] || def.default;
          return (
            <Card key={def.key} elevation={0} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 3 }}>
              <CardContent>
                <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ md: 'center' }} justifyContent="space-between">
                  <Box sx={{ maxWidth: 520 }}>
                    <Typography fontWeight={700}>{def.label}</Typography>
                    <Typography variant="body2" color="text.secondary">{def.description}</Typography>
                    <Typography variant="caption" color="primary.main" sx={{ display: 'block', mt: 0.5 }}>
                      {def.kind === 'material_types' ? (value === 'all' ? 'No limit: every material type' : 'Only the material types chosen here') : SCOPE_META[value]?.hint}
                    </Typography>
                  </Box>
                  {def.kind === 'material_types' ? (
                    <MaterialTypesPicker value={value} types={types} readOnly={readOnly} onChange={(v) => onChange({ ...scopes, [def.key]: v })} />
                  ) : (
                  <ToggleButtonGroup
                    exclusive
                    size="small"
                    color="primary"
                    value={value}
                    disabled={readOnly}
                    onChange={(_, v) => v && onChange({ ...scopes, [def.key]: v })}
                  >
                    {def.scopes.map((s) => (
                      <ToggleButton key={s} value={s} sx={{ textTransform: 'none', px: 2, gap: 0.75 }}>
                        {SCOPE_META[s]?.icon}
                        {SCOPE_META[s]?.label || s}
                      </ToggleButton>
                    ))}
                  </ToggleButtonGroup>
                  )}
                </Stack>
              </CardContent>
            </Card>
          );
        })}
      </Stack>
    </Box>
  );
};

export default DataScopePanel;
