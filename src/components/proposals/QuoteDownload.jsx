import { memo, useState } from 'react';
import Icon from '../common/Icon.jsx';

// Quotation PDF download (lib/quotePdf.js). Busy while the version's lines load; shows the error in the tooltip if it fails.
function QuoteDownload({ quote, onDownload }) {
  const [state, setState] = useState({ busy: false, error: '' });
  const click = () => {
    if (state.busy) return;
    setState({ busy: true, error: '' });
    Promise.resolve()
      .then(() => onDownload(quote))
      .then(() => setState({ busy: false, error: '' }))
      .catch((e) => setState({ busy: false, error: String((e && e.message) || e) }));
  };
  const title = state.error ? 'Download failed: ' + state.error : 'Download ' + quote.quoteNumber + ' as PDF';
  return (
    <button type="button" className={'btn outline sm quote-dl' + (state.error ? ' has-error' : '')} onClick={click}
      disabled={state.busy} aria-busy={state.busy} title={title}>
      <Icon name={state.error ? 'alert' : 'download'} size={14} />{state.busy ? 'Preparing…' : quote.quoteNumber}
    </button>
  );
}
export default memo(QuoteDownload);
