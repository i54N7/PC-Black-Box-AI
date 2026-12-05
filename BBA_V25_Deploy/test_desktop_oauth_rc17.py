import io
import json
import unittest
from unittest.mock import patch
import desktop_oauth as d

CLIENT='11111111-1111-1111-1111-111111111111'
UID='22222222-2222-2222-2222-222222222222'
AID='33333333-3333-3333-3333-333333333333'
URL=d.CALLBACK+'?code='+'c'*43+'&state='+'s'*43

class ConsentTests(unittest.TestCase):
    def call(self,action='details',origin='https://bbasaker.com',user_id=UID):
        body=json.dumps({'authorization_id':AID,'action':action,'user_id':user_id}).encode()
        env={'PATH_INFO':'/oauth/consent/api','REQUEST_METHOD':'POST','HTTP_HOST':'bbasaker.com','HTTP_ORIGIN':origin,'CONTENT_TYPE':'application/json','CONTENT_LENGTH':str(len(body)),'wsgi.input':io.BytesIO(body)}
        status=[]
        result=d.application(env,lambda s,h:status.append(s))
        return int(status[0].split()[0]),json.loads(b''.join(result))
    def details(self): return {'client':{'id':CLIENT},'redirect_uri':d.CALLBACK,'user':{'id':UID},'scope':'openid email profile'}
    def setUp(self):
        for p in (patch.dict('os.environ',{'BBA_DESKTOP_OAUTH_CLIENT_ID':CLIENT}),patch.object(d.account_api,'session',return_value=('test-token',{'id':UID,'email':'test@example.invalid'},[]))):
            p.start();self.addCleanup(p.stop)
    def test_details(self):
        with patch.object(d.account_api,'upstream',return_value=self.details()):
            self.assertEqual(self.call()[0],200)
    def test_approve(self):
        with patch.object(d.account_api,'upstream',side_effect=[self.details(),{'redirect_url':URL}]):
            self.assertEqual(self.call('approve'),(200,{'user':{'id':UID,'email':'test@example.invalid'},'redirect_url':URL}))
    def test_cross_origin(self):
        with patch.object(d.account_api,'upstream') as upstream:
            self.assertEqual(self.call(origin='https://evil.invalid')[0],403);upstream.assert_not_called()
    def test_wrong_user(self):
        with patch.object(d.account_api,'upstream') as upstream:
            self.assertEqual(self.call('approve',user_id='other')[0],403);upstream.assert_not_called()
    def test_wrong_client(self):
        details=self.details();details['client']['id']='wrong'
        with patch.object(d.account_api,'upstream',return_value=details): self.assertEqual(self.call()[0],403)
    def test_bad_redirect(self):
        with patch.object(d.account_api,'upstream',return_value={'redirect_url':'https://evil.invalid/?code=x'}): self.assertEqual(self.call()[0],403)
    def test_missing_config(self):
        with patch.dict('os.environ',{'BBA_DESKTOP_OAUTH_CLIENT_ID':''}): self.assertEqual(self.call()[0],503)
    def test_reject_duplicate_state(self):
        with self.assertRaises(d.account_api.ApiError): d.safe_redirect(URL+'&state='+ 'z'*43)
    def test_unauthenticated(self):
        with patch.object(d.account_api,'session',side_effect=d.account_api.ApiError(401,'sign_in')): self.assertEqual(self.call()[0],401)

if __name__=='__main__': unittest.main()
