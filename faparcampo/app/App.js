import { useCallback, useEffect, useState } from 'react';
import { Alert, BackHandler, Button, StatusBar, FlatList, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import * as Notifications from 'expo-notifications';

// 10.0.2.2 = computador visto de dentro do emulador Android
const API = 'http://10.0.2.2:3000';
const TIPOS = ['Floresta', 'Pastagem', 'Agricultura', 'Capoeira'];
// cada tela é montada ao ser aberta, então basta um useEffect
const useFocusEffect = efeito => useEffect(efeito, [efeito]);

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

async function api(caminho, opcoes) {
  const r = await fetch(API + caminho, { headers: { 'Content-Type': 'application/json' }, ...opcoes });
  const dados = await r.json();
  if (!r.ok) throw new Error(dados.erro);
  return dados;
}

async function avisar(titulo, body) {
  await Notifications.setNotificationChannelAsync('default', { name: 'Avisos', importance: Notifications.AndroidImportance.HIGH });
  const { granted } = await Notifications.requestPermissionsAsync();
  if (granted) await Notifications.scheduleNotificationAsync({ content: { title: titulo, body }, trigger: null });
}

const Botao = ({ titulo, onPress }) => <View style={s.botao}><Button title={titulo} onPress={onPress} color="#1f6b45" /></View>;

const Tipos = ({ valor, onChange }) => (
  <View style={s.linha}>
    {TIPOS.map(t => (
      <Pressable key={t} onPress={() => onChange(valor === t ? '' : t)} style={[s.chip, valor === t && s.ativo]}>
        <Text style={valor === t && s.textoAtivo}>{t}</Text>
      </Pressable>
    ))}
  </View>
);

function Lista({ navigation }) {
  const [pontos, setPontos] = useState([]);
  const [nome, setNome] = useState('');
  const [cobertura, setCobertura] = useState('');
  const [faparMin, setFaparMin] = useState('');
  const [offline, setOffline] = useState(false);

  useFocusEffect(useCallback(() => {
    let atual = true;
    const filtros = new URLSearchParams({ nome, cobertura, faparMin }).toString();
    api('/pontos?' + filtros)
      .then(dados => {
        if (!atual) return;
        setPontos(dados); setOffline(false);
        if (!nome && !cobertura && !faparMin) AsyncStorage.setItem('pontos', JSON.stringify(dados));
      })
      .catch(async () => {
        const salvo = await AsyncStorage.getItem('pontos');
        if (atual) { setPontos(salvo ? JSON.parse(salvo) : []); setOffline(true); }
      });
    return () => { atual = false; };
  }, [nome, cobertura, faparMin]));

  return (
    <View style={s.tela}>
      <TextInput style={s.campo} placeholder="Buscar por nome" value={nome} onChangeText={setNome} />
      <TextInput style={s.campo} placeholder="FAPAR mínimo (ex.: 0,5)" keyboardType="decimal-pad" value={faparMin} onChangeText={setFaparMin} />
      <Tipos valor={cobertura} onChange={setCobertura} />
      {offline && <Text style={s.aviso}>Sem conexão: mostrando a última lista salva, sem filtros.</Text>}
      <FlatList
        data={pontos}
        keyExtractor={p => String(p.id)}
        ListEmptyComponent={<Text>Nenhum ponto. Toque em “Novo ponto”.</Text>}
        renderItem={({ item }) => (
          <Pressable style={s.card} onPress={() => navigation.navigate('Detalhes', { ponto: item })}>
            <Text style={s.titulo}>{item.nome}</Text>
            <Text>{item.cobertura}{item.fapar != null ? `, FAPAR ${item.fapar.toFixed(2)}` : ''}</Text>
          </Pressable>
        )}
      />
      <Botao titulo="Novo ponto" onPress={() => navigation.navigate('Ponto')} />
    </View>
  );
}

function Formulario({ navigation, route }) {
  const antigo = route.params?.ponto;
  const [p, setP] = useState(antigo ?? { nome: '', cobertura: '', observacao: '' });
  const [salvando, setSalvando] = useState(false);
  const mudar = novo => setP(a => ({ ...a, ...novo }));

  async function localizar() {
    try {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (!granted) return Alert.alert('Permita o acesso à localização.');
      const { coords } = await Location.getCurrentPositionAsync();
      mudar({ latitude: coords.latitude, longitude: coords.longitude });
    } catch { Alert.alert('Não foi possível obter a posição. Verifique o GPS.'); }
  }
  async function fotografar() {
    const { granted } = await ImagePicker.requestCameraPermissionsAsync();
    if (!granted) return Alert.alert('Permita o acesso à câmera.');
    const r = await ImagePicker.launchCameraAsync({ quality: 0.5 });
    if (!r.canceled) mudar({ foto: r.assets[0].uri });
  }
  async function salvar() {
    if (!p.nome || !p.cobertura || p.latitude == null) return Alert.alert('Informe nome, cobertura e localização.');
    setSalvando(true);
    try {
      const salvo = await api(antigo ? `/pontos/${antigo.id}` : '/pontos', { method: antigo ? 'PUT' : 'POST', body: JSON.stringify(p) });
      avisar(antigo ? 'Ponto atualizado' : 'Ponto cadastrado', salvo.nome).catch(() => {});
      navigation.popTo('Detalhes', { ponto: salvo });
    } catch (e) { Alert.alert('Não foi possível salvar', e.message); setSalvando(false); }
  }

  return (
    <ScrollView style={s.tela} keyboardShouldPersistTaps="handled">
      <TextInput style={s.campo} placeholder="Nome do ponto" value={p.nome} onChangeText={nome => mudar({ nome })} />
      <Tipos valor={p.cobertura} onChange={cobertura => mudar({ cobertura })} />
      <TextInput style={s.campo} placeholder="Observação" value={p.observacao} onChangeText={observacao => mudar({ observacao })} />
      <Text>{p.latitude != null ? `${p.latitude.toFixed(5)}, ${p.longitude.toFixed(5)}` : 'Sem localização'}</Text>
      <Botao titulo="Capturar localização" onPress={localizar} />
      {p.foto && <Image source={{ uri: p.foto }} style={s.foto} />}
      <Botao titulo="Tirar foto" onPress={fotografar} />
      <Botao titulo={salvando ? 'Salvando…' : 'Salvar ponto'} onPress={salvando ? undefined : salvar} />
    </ScrollView>
  );
}

function Detalhes({ navigation, route }) {
  const { ponto } = route.params;
  const [sat, setSat] = useState(null);
  const [status, setStatus] = useState('');
  useFocusEffect(useCallback(() => { setSat(null); setStatus(''); }, [ponto]));

  async function consultar() {
    setStatus('Consultando o satélite…');
    try { setSat(await api(`/pontos/${ponto.id}/fapar`)); setStatus(''); }
    catch (e) { setStatus(e.message); }
  }

  return (
    <ScrollView style={s.tela}>
      <Text style={s.titulo}>{ponto.nome}</Text>
      <Text>{ponto.cobertura}. {ponto.observacao}</Text>
      <Text>{ponto.latitude.toFixed(5)}, {ponto.longitude.toFixed(5)}</Text>
      {ponto.foto && <Image source={{ uri: ponto.foto }} style={s.foto} />}
      <Botao titulo="Consultar FAPAR do satélite" onPress={consultar} />
      <Text>{status}</Text>
      {sat && <Text style={s.titulo}>Média: {sat.media.toFixed(2)}</Text>}
      {sat?.serie.map(i => (
        <View key={i.data} style={s.medida}>
          <Text>{i.data}: {i.fapar.toFixed(2)}</Text>
          <View style={[s.barra, { width: `${i.fapar * 100}%` }]} />
        </View>
      ))}
      <Botao titulo="Editar ponto" onPress={() => navigation.navigate('Ponto', { ponto: sat ? { ...ponto, fapar: sat.media } : ponto })} />
    </ScrollView>
  );
}

const TELAS = { Lista: [Lista, 'FaparCampo'], Ponto: [Formulario, 'Ponto'], Detalhes: [Detalhes, 'Detalhes'] };

export default function App() {
  const [pilha, setPilha] = useState([{ nome: 'Lista' }]);
  const navigation = {
    navigate: (nome, params) => setPilha(p => [...p, { nome, params }]),
    popTo: (nome, params) => setPilha(p => {
      const i = p.findIndex(t => t.nome === nome);
      return [...p.slice(0, i < 0 ? -1 : i), { nome, params }];
    }),
  };
  const voltar = () => setPilha(p => p.slice(0, -1));

  useEffect(() => {
    const botao = BackHandler.addEventListener('hardwareBackPress', () => {
      if (pilha.length === 1) return false;
      voltar();
      return true;
    });
    return () => botao.remove();
  }, [pilha]);

  const atual = pilha[pilha.length - 1];
  const [Tela, tituloTela] = TELAS[atual.nome];
  return (
    <View style={{ flex: 1 }}>
      <View style={s.topo}>
        {pilha.length > 1 && <Pressable onPress={voltar}><Text style={s.topoTexto}>Voltar</Text></Pressable>}
        <Text style={s.topoTexto}>{tituloTela}</Text>
      </View>
      <Tela key={pilha.length + atual.nome} navigation={navigation} route={atual} />
    </View>
  );
}

const s = StyleSheet.create({
  topo: { flexDirection: 'row', gap: 20, backgroundColor: '#14442d', padding: 16, paddingTop: (StatusBar.currentHeight ?? 40) + 12 },
  topoTexto: { color: '#fff', fontSize: 18 },
  tela: { flex: 1, padding: 16, backgroundColor: '#f3f7f4' },
  campo: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#b7c9bd', borderRadius: 6, padding: 10, marginBottom: 8 },
  linha: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 },
  chip: { borderWidth: 1, borderColor: '#1f6b45', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 },
  ativo: { backgroundColor: '#1f6b45' },
  textoAtivo: { color: '#fff' },
  card: { backgroundColor: '#fff', padding: 14, borderRadius: 8, marginBottom: 8 },
  titulo: { fontSize: 18, fontWeight: 'bold' },
  aviso: { color: '#8a5300', marginBottom: 8 },
  botao: { marginVertical: 6, marginBottom: 10 },
  foto: { height: 200, borderRadius: 8, marginVertical: 8 },
  medida: { marginBottom: 8 },
  barra: { height: 8, backgroundColor: '#1f6b45', borderRadius: 4 },
});
