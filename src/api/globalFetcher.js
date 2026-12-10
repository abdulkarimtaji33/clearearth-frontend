// SWR fetcher function
import formatApiErrorMessage from '../utils/formatApiError';

// Read the server's message from a failed response so users see the real reason.
const failWith = async (res, fallback) => {
  let data = null;
  try { data = await res.json(); } catch (e) { /* non-JSON body */ }
  const error = new Error(formatApiErrorMessage(data, fallback));
  error.status = res.status;
  throw error;
};

const getFetcher = (url) =>
  fetch(url).then((res) => {
    if (!res.ok) {
      return failWith(res, 'The data could not be loaded. Please try again.');
    }
    return res.json();
  });

const postFetcher = (url, arg) =>
  fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(arg),
  }).then((res) => {
    if (!res.ok) {
      return failWith(res, 'Your data could not be saved. Please try again.');
    }
    return res.json();
  });

const putFetcher = (url, arg) =>
  fetch(url, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(arg),
  }).then((res) => {
    if (!res.ok) {
      return failWith(res, 'Your changes could not be saved. Please try again.');
    }
    return res.json();
  });

const patchFetcher = (url, arg) =>
  fetch(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(arg),
  }).then((res) => {
    if (!res.ok) {
      return failWith(res, 'Your changes could not be saved. Please try again.');
    }
    return res.json();
  });

const deleteFetcher = (url, arg) =>
  fetch(url, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(arg),
  }).then((res) => {
    if (!res.ok) {
      return failWith(res, 'The item could not be deleted. Please try again.');
    }
    return res.json();
  });

export { getFetcher, postFetcher, putFetcher, deleteFetcher, patchFetcher };
