/* equations.js — реакции для демонстрации уравнивания. Коэффициенты НЕ записываем:
   сайт подбирает их сам (алгоритм в chem.js), поэтому ошибиться в ответе нельзя.
   Проверка: node tools/check-data.js. grades — для каких классов показывать. */
(function () {
  var L = function (level, grades, topic, list) {
    return list.map(function (eq) { return { eq: eq, level: level, grades: grades, topic: topic }; });
  };

  window.EQUATIONS = [].concat(
    L(1, [8], 'Соединение', ['H2 + O2 -> H2O', 'Mg + O2 -> MgO', 'Na + Cl2 -> NaCl', 'Al + O2 -> Al2O3', 'Fe + Cl2 -> FeCl3', 'N2 + H2 -> NH3']),
    L(1, [8], 'Разложение', ['KClO3 -> KCl + O2', 'H2O2 -> H2O + O2']),
    L(1, [8], 'Замещение', ['Zn + HCl -> ZnCl2 + H2']),
    L(1, [8, 10], 'Горение', ['CH4 + O2 -> CO2 + H2O']),

    L(2, [8, 9], 'Замещение', ['Al + HCl -> AlCl3 + H2', 'Fe2O3 + H2 -> Fe + H2O']),
    L(2, [8, 9], 'Обмен', ['Ca(OH)2 + HCl -> CaCl2 + H2O', 'Na2CO3 + HCl -> NaCl + H2O + CO2', 'CuSO4 + NaOH -> Cu(OH)2 + Na2SO4', 'AgNO3 + CaCl2 -> AgCl + Ca(NO3)2', 'Al2O3 + H2SO4 -> Al2(SO4)3 + H2O', 'FeCl3 + NaOH -> Fe(OH)3 + NaCl']),

    L(3, [10], 'Горение', ['C2H6 + O2 -> CO2 + H2O', 'C3H8 + O2 -> CO2 + H2O', 'C2H5OH + O2 -> CO2 + H2O', 'C2H4 + O2 -> CO2 + H2O', 'C2H2 + O2 -> CO2 + H2O', 'C6H6 + O2 -> CO2 + H2O']),
    L(3, [10], 'Органические реакции', ['CaC2 + H2O -> Ca(OH)2 + C2H2', 'CH3COOH + Na2CO3 -> CH3COONa + H2O + CO2']),

    L(4, [9, 11], 'ОВР', ['Fe + O2 -> Fe3O4', 'Cu + HNO3 -> Cu(NO3)2 + NO2 + H2O', 'KMnO4 + HCl -> KCl + MnCl2 + Cl2 + H2O']),
    L(4, [11], 'ОВР', ['FeS2 + O2 -> Fe2O3 + SO2', 'NH3 + O2 -> NO + H2O', 'Al + Fe2O3 -> Al2O3 + Fe'])
  );
})();
