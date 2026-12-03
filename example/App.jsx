import React, {useState} from 'react';
import {Button, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import {DetectorCamera} from '../example.jsx';

export default function App() {
  const [file, setFile] = useState(null);
  const [classes, setClasses] = useState('');
  const [side, setSide] = useState('640');
  const [rotation, setRotation] = useState(0);
  const [session, setSession] = useState(null);
  const [error, setError] = useState('');

  async function pickModel() {
    try {
      const result = await DocumentPicker.getDocumentAsync({copyToCacheDirectory: true});
      if (!result.canceled) {
        setFile(result.assets[0]);
        setError('');
      }
    } catch (reason) {
      setError(String(reason));
    }
  }

  function start() {
    const labels = classes.split(',').map(label => label.trim());
    const inputSide = Number(side);
    if (!file || labels.some(label => !label) || !Number.isSafeInteger(inputSide) || inputSide < 1) {
      setError('Choose a model, enter its labels in training order and enter a positive integer side.');
      return;
    }
    const path = decodeURIComponent(file.uri.replace(/^file:\/\//, ''));
    setSession({modelPath: path, labels, side: inputSide});
    setError('');
  }

  return <SafeAreaView style={styles.screen}>
    {session ? <>
      <DetectorCamera {...session} rotation={rotation} />
      <Button title={`Overlay rotation: ${rotation}°`} onPress={() => setRotation((rotation + 90) % 360)} />
      <Button title="Close detector" onPress={() => setSession(null)} />
    </> : <ScrollView contentContainerStyle={styles.form}>
      <Text style={styles.title}>Test your detector</Text>
      <Button title="Choose ONNX file" onPress={pickModel} />
      {file && <Text>{file.name}</Text>}
      <Text>Class labels in training order, separated by commas</Text>
      <TextInput style={styles.input} value={classes} onChangeText={setClasses} multiline autoCapitalize="none" />
      <Text>Square input side in pixels</Text>
      <TextInput style={styles.input} value={side} onChangeText={setSide} keyboardType="number-pad" />
      {!!error && <Text accessibilityRole="alert">{error}</Text>}
      <View><Button title="Open camera" onPress={start} /></View>
    </ScrollView>}
  </SafeAreaView>;
}
const styles = StyleSheet.create({
  screen: {flex: 1}, form: {padding: 24, gap: 12},
  title: {fontSize: 24, fontWeight: '600'}, input: {borderWidth: 1, padding: 8}
});
