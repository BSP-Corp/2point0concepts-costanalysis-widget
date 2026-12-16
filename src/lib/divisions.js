import { createContext, useContext } from 'react';

/* Division (Reporting_Tags "Division" options) for the header dropdown and the Work Packages Division column.
   options: [{ id, name, code }] from Widget.get_cost_analysis (context.divisions); defaultId / defaultName: the quote's
   Division (Estimate.Division, first filled from the CRM deal) — new lines start with it. */
const DivisionContext = createContext({ options: [], defaultId: '', defaultName: '' });
export const DivisionProvider = DivisionContext.Provider;
export const useDivisions = () => useContext(DivisionContext);
export const divisionLabel = (d) => (d ? d.name || d.code || '' : '');
