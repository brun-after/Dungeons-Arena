# Tutoriais e updates de jogabilidade

O menu inicial e a pausa abrem o mesmo arquivo. A aba Jogo é comum a todas as classes. Em Personagem, cada classe tem aulas de mecânicas, três formas de jogar e duas sugestões que consultam os estilos atuais. Na partida, Mostrar no jogo destaca o controle real. Simular usa um jogador de exemplo em um combate descartável.

## Habilidades iniciais

As duas primeiras aulas de cada classe em `src/ui/tutoriais/licoes.ts` seguem a ordem de `iniciais` do catálogo de classes. Cada habilidade tem sua própria aula em `src/ui/tutoriais/iniciais.ts`. Escreva pelo menos três passos, o resultado esperado e a sequência da simulação. Uma demonstração do combo pode vir depois das duas práticas individuais.

Ao mudar uma habilidade, confira como `src/ui/tutoriais/pratica.ts` identifica a etapa, o controle a destacar e a conclusão pelos eventos locais e pelo estado do combate. O guia observa a partida sem emitir comandos. Para ajustar o ritmo da demonstração, revise `src/ui/treino/simulacao.ts`. Os testes em `tests/unit/tutoriais.test.ts` executam cada sequência no motor e verificam se a prática chega ao último passo e à conclusão.

## Menu do personagem e Criar

Na partida, o roteiro em `src/ui/tutoriais/roteiro.ts` indica o controle de cada etapa do menu. Próximo pede a ação pendente e volta a mostrar o botão, inclusive depois de rolar a página. Pular continua disponível. Ao mudar um botão, confira o seletor, o nome exibido no aviso e a instrução curta ao lado do alvo. As cores são compartilhadas com a mochila em `src/ui/menu-acessivel.css`.

Nas aulas de transmutação, `src/ui/tutoriais/bancada.ts` monta uma bancada de exemplo com uma ficha separada, sem enviar comandos à partida. Os exemplos em `licoes.ts` também alimentam o simulador. A aula de portais fica disponível para leitura em todos os modos e para prática apenas no Mundo. Os testes verificam se as receitas são válidas, se os passos de menu exigem interação e se a comparação de resultados funciona sem confirmar uma transmutação.

## Como publicar uma mudança

1. Verifique se a mudança é pública e altera uma decisão do jogador. Não coloque segredos, notas técnicas, ajustes de desempenho ou mudanças apenas visuais no catálogo enviado ao cliente.
2. Em `src/ui/tutoriais/licoes.ts`, revise a etapa afetada ou escreva uma nova. Mantenha o identificador da etapa quando revisar o texto. Confira o alvo na barra, no menu e no toque. Para uma interação, inclua em `treino` os IDs na ordem de uso. A Retorta aceita também os comandos `beber` e `aliado`.
3. No início de `notas`, em `src/ui/tutoriais/novidades.ts`, adicione uma entrada por mudança com ID novo e estável, data, tema, ID da lição e uma frase que diga o que muda para quem joga. Use o tema `jogo` para as globais. Só as globais com `destaque: true` aparecem na entrada. Para uma classe, use o ID do catálogo do jogo, por exemplo `aventureiro` para o Druida. Não reaproveite IDs de notas antigas.
4. Rode `npm test -- tests/unit/tutoriais.test.ts tests/unit/treino-menu.test.ts` e `npm run test:e2e -- tutoriais.spec.ts`. Acrescente uma asserção do efeito para cada nova interação complexa. Confira o estado do combate e a demonstração visual.

A seleção das notas é editorial. Os testes conferem classes, habilidades iniciais, estilos, simulações, destinos e leitura. Uma mudança de regra feita só no motor ainda requer revisar os textos e cadastrar a nota.

## Leitura

A leitura usa as preferências do perfil, com uma chave por nota. A entrada registra o conjunto apresentado, inclusive ao pular. Consultar o histórico registra as notas exibidas. Pular encerra o painel atual. Não exibir mais tutoriais desliga os convites de todas as classes e mantém os próximos updates. Para reativar os convites, marque Oferecer tutoriais ao entrar na aba Jogo ou Personagem. Os tutoriais concluídos ficam disponíveis para consulta manual.
