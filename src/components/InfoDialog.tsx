import { Modal } from './Modal'

interface Props {
  /** Small uppercase label above the title (e.g. "Rule", "Magic Item"). */
  kicker: string
  title: string
  body: string
  onClose: () => void
}

/** Small popup explaining a rule or item when its ⓘ control is clicked. */
export function InfoDialog({ kicker, title, body, onClose }: Props) {
  return (
    <Modal kicker={kicker} title={title} className="modal-rule" onClose={onClose}>
      <p className="rule-body">{body}</p>
    </Modal>
  )
}
