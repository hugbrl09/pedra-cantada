import type { Rules } from '../domain/types';
import { Choice } from './Fields';

interface RulesFieldsProps {
  rules: Rules;
  onChange: (part: Partial<Rules>) => void;
}

/** As regras que os organizadores decidem na hora. */
export function RulesFields({ rules, onChange }: RulesFieldsProps) {
  return (
    <>
      <section className="rule">
        <h2>A diagonal vale?</h2>
        <Choice
          label="A diagonal vale?"
          value={rules.allowDiagonal ? 'sim' : 'nao'}
          options={[
            { value: 'sim', label: 'Vale' },
            { value: 'nao', label: 'Não vale' },
          ]}
          onChange={(value) => onChange({ allowDiagonal: value === 'sim' })}
        />
        <p className="hint">Horizontal, vertical e cartela cheia valem sempre.</p>
      </section>

      <section className="rule">
        <h2>Quantas linhas cada cartela pode ganhar?</h2>
        <Choice
          label="Quantas linhas cada cartela pode ganhar?"
          value={rules.oneLinePerCard ? 'uma' : 'cada'}
          options={[
            { value: 'uma', label: 'Uma só' },
            { value: 'cada', label: 'Uma de cada' },
          ]}
          onChange={(value) => onChange({ oneLinePerCard: value === 'uma' })}
        />
        <p className="hint">
          {rules.oneLinePerCard
            ? `Uma vez: na horizontal${rules.allowDiagonal ? ', na vertical ou na diagonal' : ' ou na vertical'}. Depois, só com cartela cheia.`
            : rules.allowDiagonal
              ? 'Três vezes: uma na horizontal, uma na vertical e uma na diagonal. Depois, só com cartela cheia.'
              : 'Duas vezes: uma na horizontal e uma na vertical. Depois, só com cartela cheia.'}
        </p>
      </section>
    </>
  );
}
