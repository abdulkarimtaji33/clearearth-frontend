import { useEffect, useState } from 'react';
import { Alert, Button, Snackbar } from '@mui/material';
import { newBuildAvailable } from '../../utils/chunkReload';

const CHECK_MS = 90 * 1000;

/** Quietly checks whether a new version has been deployed and offers a refresh. Never interrupts what the user is doing. */
const NewVersionBanner = () => {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    let stop = false;
    const check = async () => {
      if (document.hidden) return;
      const yes = await newBuildAvailable();
      if (!stop && yes) setAvailable(true);
    };
    const t = setInterval(check, CHECK_MS);
    document.addEventListener('visibilitychange', check);
    return () => { stop = true; clearInterval(t); document.removeEventListener('visibilitychange', check); };
  }, []);
  return (
    <Snackbar open={available} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
      <Alert
        severity="info" variant="filled" sx={{ alignItems: 'center', borderRadius: 2 }}
        action={<Button color="inherit" size="small" onClick={() => window.location.reload()} sx={{ fontWeight: 800 }}>Refresh</Button>}
      >
        A new version of the system is available.
      </Alert>
    </Snackbar>
  );
};

export default NewVersionBanner;
