function validarChassi(chassi) {
  if (!chassi || typeof chassi !== 'string') return false;
  return /^[A-Z0-9]{6,17}$/i.test(chassi.trim());
}

function dispararAlertaFurto(bicicleta) {
  if (
    !bicicleta ||
    typeof bicicleta !== 'object' ||
    Array.isArray(bicicleta) ||
    !validarChassi(bicicleta.chassi)
  ) {
    throw new Error('Chassi inválido');
  }

  return {
    ...bicicleta,
    chassi: bicicleta.chassi.trim(),
    status: 'Furtada',
    alertaAtivo: true,
  };
}

function consultarProcedenciaPublica(bicicleta) {
  const { cpfProprietario, emailProprietario, ...dadosPublicos } = bicicleta;
  return dadosPublicos;
}

module.exports = {
  validarChassi,
  dispararAlertaFurto,
  consultarProcedenciaPublica,
};const {
  validarChassi,
  dispararAlertaFurto,
  consultarProcedenciaPublica,
} = require('../services/bikeRules');

describe('Validação de chassi', () => {
  test('aceita chassi alfanumérico válido', () => {
    expect(validarChassi('AB123456789')).toBe(true);
  });

  test('rejeita chassi vazio ou curto demais', () => {
    expect(validarChassi('')).toBe(false);
    expect(validarChassi('123')).toBe(false);
  });
});

describe('Alerta de furto', () => {
  test('rejeita bicicleta nula ou ausente', () => {
    expect(() => dispararAlertaFurto(null)).toThrow('Chassi inválido');
    expect(() => dispararAlertaFurto(undefined)).toThrow('Chassi inválido');
  });

  test('normaliza espaços no chassi sem alterar a bicicleta original', () => {
    const bike = { chassi: ' AB123456 ' };
    const resultado = dispararAlertaFurto(bike);

    expect(resultado.chassi).toBe('AB123456');
    expect(bike.chassi).toBe(' AB123456 ');
  });

  test('marca como furtada e omite dados pessoais da consulta pública', () => {
    const bike = {
      chassi: 'OG987654321',
      modelo: 'Oggi Big Wheel 7.0',
      status: 'Seguro',
      cpfProprietario: '123.456.789-00',
      emailProprietario: 'ciclista@email.com',
    };

    const bikeFurtada = dispararAlertaFurto(bike);
    const respostaPublica = consultarProcedenciaPublica(bikeFurtada);

    expect(bikeFurtada.status).toBe('Furtada');
    expect(bikeFurtada.alertaAtivo).toBe(true);
    expect(respostaPublica.cpfProprietario).toBeUndefined();
    expect(respostaPublica.emailProprietario).toBeUndefined();
  });
});
