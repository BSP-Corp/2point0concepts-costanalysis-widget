/* Line Item samples only: stands in for components/workpackages/WorkPackagesView.jsx in the samples build.
   App passes the same props it gives the production view; the selected sample renders them. */
import { createContext, memo, useContext } from 'react';
import S1Grid from './S1Grid.jsx';
import S2Formula from './S2Formula.jsx';
import S3Sentence from './S3Sentence.jsx';
import S4Dock from './S4Dock.jsx';
import S5Inspector from './S5Inspector.jsx';

export const SAMPLES = [
  { id: '1', name: 'Property grid', note: 'Popup: label | value sheet in two columns · spreadsheet list with sheet-tab header', View: S1Grid },
  { id: '2', name: 'Column sheet', note: 'Popup: labels as column headers, values beneath, in short bands · formula list', View: S2Formula },
  { id: '3', name: 'Grouped settings', note: 'Popup: rounded groups, labels left, values right · quotation-style list', View: S3Sentence },
  { id: '4', name: 'Docked grid', note: 'Popup: three label | value grids rising from the bottom, list stays visible · toolbar header', View: S4Dock },
  { id: '5', name: 'Dark grid', note: 'Popup: dark label | value grid with coloured section strips · list grouped by category', View: S5Inspector }
];
export const SampleContext = createContext('1');

function SampleWorkPackages(props) {
  const id = useContext(SampleContext);
  const { View } = SAMPLES.find((s) => s.id === id) || SAMPLES[0];
  return <View {...props} />;
}
export default memo(SampleWorkPackages);
