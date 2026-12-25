// As luzes pontuais puladas no shader (24/12/2026, D-242). O número de luzes da cena faz parte da chave de cada programa
// de vídeo: acender as oito tochas no entardecer (e apagá-las no amanhecer) recompilava todos os materiais do mundo no
// mesmo quadro, e o jogo parava por segundos. Agora as oito estão sempre na conta, e o shader não calcula a apagada nem
// a que não alcança o ponto. De dia elas não custam, e à noite cada ponto paga só as tochas que o iluminam.
// O three repete a conta inteira uma vez por luz; aqui é um laço com uma conta só, que o Windows compila bem mais rápido.

import { ShaderChunk } from 'three';

const PONTUAIS = '#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )';

/** As pontuais sem sombra num laço. Com sombra (o jogo não usa), vale o trecho do three, que vem depois deste. */
const LACO = `#if ( NUM_POINT_LIGHTS > 0 ) && ( NUM_POINT_LIGHT_SHADOWS == 0 ) && defined( RE_Direct )

	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {

		if ( pointLights[ i ].color == vec3( 0.0 ) ) continue;
		getPointLightInfo( pointLights[ i ], geometryPosition, directLight );
		if ( directLight.visible ) RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );

	}

#elif`;

/** O trecho das luzes do three com as pontuais puladas, ou null se ele não é o esperado (o three mudou). Puro. */
export function comLuzesPuladas(trecho: string): string | null {
  const partes = trecho.split(PONTUAIS);
  return partes.length === 2 ? partes.join(PONTUAIS.replace('#if', LACO)) : null;
}

let posto = false;

/** Troca o trecho das luzes do three, uma vez, antes de qualquer programa. Sem o trecho esperado, fica o do three. */
export function pularLuzesApagadas(): void {
  if (posto) return;
  posto = true;
  ShaderChunk.lights_fragment_begin = comLuzesPuladas(ShaderChunk.lights_fragment_begin) ?? ShaderChunk.lights_fragment_begin;
}
