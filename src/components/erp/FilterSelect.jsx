import React from 'react';
import { Autocomplete, TextField } from '@mui/material';

/**
 * Searchable dropdown for list filters. `options` are { value, label }; an empty value means "no filter".
 * Type to narrow the list, clear with the x.
 */
const FilterSelect = ({ label, value, onChange, options, allLabel = 'All', width = 190, loading = false }) => {
  const selected = options.find((o) => String(o.value) === String(value)) || null;
  return (
    <Autocomplete
      size="small"
      sx={{ width }}
      options={options}
      value={selected}
      loading={loading}
      onChange={(_, o) => onChange(o ? o.value : '')}
      getOptionLabel={(o) => o.label}
      isOptionEqualToValue={(a, b) => String(a.value) === String(b.value)}
      noOptionsText="No match"
      renderInput={(params) => <TextField {...params} label={label} placeholder={allLabel} />}
    />
  );
};

export default FilterSelect;
