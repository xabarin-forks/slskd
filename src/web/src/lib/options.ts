import api from './api';

export const getCurrent = async (): Promise<any> => {
  return (await api.get('/options')).data;
};

export const getCurrentDebugView = async (): Promise<any> => {
  return (await api.get('/options/debug')).data;
};

export const getYaml = async (): Promise<string> => {
  return (await api.get('/options/yaml')).data;
};

export const getYamlLocation = async (): Promise<string> => {
  return (await api.get('/options/yaml/location')).data;
};

export const validateYaml = async ({ yaml }: { yaml: string }): Promise<any> => {
  return (await api.post('/options/yaml/validate', yaml)).data;
};

export const updateYaml = async ({ yaml }: { yaml: string }): Promise<any> => {
  return (await api.put('/options/yaml', yaml)).data;
};
