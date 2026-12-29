import Icon from './Icon'

const suggestions = [
  { icon: 'code', prompt: 'Explain closures in JavaScript' },
  { icon: 'bug', prompt: 'Help me debug a code snippet' },
  { icon: 'compare', prompt: 'Compare React and Vue' },
  { icon: 'bulb', prompt: 'Suggest a weekend project idea' },
]

export default function EmptyState({ onSelectPrompt }) {
  return (
    <section className="welcome">
      <img className="logo" src="/omnibot.svg" width="54" alt="" />
      <h2>How can I help today?</h2>
      <p>Try a suggestion or write your own prompt.</p>
      <div className="suggestions">
        {suggestions.map(({ icon, prompt }) => (
          <button key={icon} onClick={() => onSelectPrompt(prompt)}>
            <Icon name={icon} size={19} />
            {prompt}
            <Icon name="arrow" size={16} />
          </button>
        ))}
      </div>
    </section>
  )
}
