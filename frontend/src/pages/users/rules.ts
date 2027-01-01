// The same limits as the server
export const validUsername = (username: string) => username.length >= 3 && username.length <= 50;
export const validPassword = (password: string) => password.length >= 8 && password.length <= 72;
