import { Button, Flex, Title } from '@mantine/core';
import { Container } from '@medplum/react';
import type { JSX } from 'react';


export function SignInPage(): JSX.Element {
  const handleSignIn = () => {
    const url = 'http://localhost:4000/signin';
    window.location.href = url;
  };

  return (
    <Container pt={120} size={650} >
    <Flex  direction={'column'} px={12} py={60}  bg="rgba(250, 250, 250, 0.92)" justify={'center'} align='center' >
      <Title>Sign in to OpenEmr</Title>
      <Button onClick={handleSignIn}>Sign In To OpenEmr</Button>
    </Flex>
    </Container>
  );
}
