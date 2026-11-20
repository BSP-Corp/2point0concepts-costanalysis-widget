import { memo } from 'react';
import Icon from './Icon.jsx';

/* Information banner for a part of the redesign that is not live yet.
   tone "dev": still in development · tone "setup": waits for its Zoho Creator forms. compact: one line inside another card. */
function DevNotice({ title, text, tone = 'dev', compact }) {
  return (
    <div className={'ca-notice ' + tone + (compact ? ' compact' : '')} role="status">
      <span className="ca-notice-ico" aria-hidden="true"><Icon name={tone === 'dev' ? 'history' : 'alert'} size={compact ? 12 : 16} /></span>
      <div className="ca-notice-text">
        <b>{title}<span className="ca-notice-tag">{tone === 'dev' ? 'In development' : 'Setup pending'}</span></b>
        <span>{text}</span>
      </div>
    </div>
  );
}
export default memo(DevNotice);
