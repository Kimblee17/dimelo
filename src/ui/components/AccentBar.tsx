const CHARACTERS = ['á', 'é', 'í', 'ó', 'ú', 'ñ', 'ü', '¿', '¡']

export function AccentBar({ onInsert }: { onInsert: (character: string) => void }) {
  return (
    <div className="accent-bar" aria-label="Caractères espagnols">
      {CHARACTERS.map((character) => (
        <button
          key={character}
          type="button"
          // Garde le focus (et le clavier mobile) sur le champ de réponse.
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onInsert(character)}
        >
          {character}
        </button>
      ))}
    </div>
  )
}
