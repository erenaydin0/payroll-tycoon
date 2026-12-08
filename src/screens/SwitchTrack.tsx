/** The drawn switch of a whole-row switch button (the row is the control, so the track is decoration): same look as the standing-order Switch. */
export default function SwitchTrack({ on }: { on: boolean }) {
  return <i className={`switch-track${on ? ' is-on' : ''}`} aria-hidden="true" />
}
