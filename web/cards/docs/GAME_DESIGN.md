# Game Design — Magic Etheria (`v5.0.0`)

## Visão Geral
TCG tático mobile portrait com combate 2.5D: cada carta jogada forma um pedestal em perspectiva e seu herói ou monstro permanece vivo em animação *idle* sobre o campo, avançando para atacar e conjurar habilidades.

## Raridades & Cartas
- Total atual: **343 cartas** (**331 unidades 2.5D** com caminhada real + **12 magias** com arte própria).
- Raridades: `R` (escala `+22%`), `SR` (`+26%`), `SSR` (`+32%`, entrada cinematográfica e prioridade máxima de voz) e `SPELL`.
- Níveis de coleção: `1` a `4` (cada nível acima de `1` adiciona `+1 ATK` e `+1 HP` nas unidades).

## Keywords (7)
- `taunt` (Provocar): obriga o oponente a atacar esta unidade antes das demais ou do comandante.
- `rush` (Ímpeto): pode atacar no mesmo turno em que entra em campo.
- `ranged` (Distância): ataca disparando projéteis sem receber contra-ataque corpo a corpo.
- `divine_shield` (Escudo Divino): anula completamente o primeiro dano recebido (inclusive `venom`).
- `lifesteal` (Roubo de Vida): cura o comandante aliado igual ao dano causado.
- `venom` (Veneno): qualquer dano positivo elimina instantaneamente o alvo sem escudo.
- `double_strike` (Ataque Duplo): permite 2 ataques por turno.

## Os 3 Sistemas de Sinergia & Combo
1. **Facções (6):** `celestial`, `draconic`, `shadow`, `feral`, `arcane`, `mecha`. Bônus em `2+` e `3+` unidades vivas em campo.
2. **Funções (6):** `tank`, `bruiser`, `assassin`, `marksman`, `mage`, `support`. Bônus em `2+` unidades vivas em campo (incluindo aumento de `spellPower`).
3. **Combos de Turno (60 cartas) & Vínculos (`bonds`, 10 pares/trios):**
   - Combo ativa quando uma carta com propriedade `combo` é jogada após ao menos 1 carta no mesmo turno.
   - Vínculos disparam efeito cinematográfico conjunto quando todas as cartas listadas em `bond.cards` estão vivas no mesmo lado.

## Economia
- **Ouro:** moeda comum ganha em vitórias e cartas duplicadas no nível máximo.
- **Cristais:** moeda premium para abrir pacotes (`packCost: 200`, primeiro pacote grátis para novos jogadores).
- **Rota GM:** recursos infinitos, todas as cartas liberadas e spawner em tempo real para QA.

## Sistema de Vozes (14 perfis x 3 eventos)
Eventos: `summon`, `attack`, `death`.
- **8 arquétipos humanoides:** `knight`, `valkyrie`, `mage_m`, `mage_f`, `assassin_f`, `ranger_m`, `shadow_lord`, `titan_celestial`.
- **6 perfis de criaturas/monstros:** `mon_mecha`, `mon_draconic` (neutro), `mon_feral` (neutro), `mon_shadow`, `mon_arcane`, `mon_celestial`.
- Prioridade anti-corte: `SSR summon (4) > summon (3) > attack (2) > death (1)`.
