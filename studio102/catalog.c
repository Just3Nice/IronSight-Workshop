// Compile the actual Workshop shaders in an offscreen OpenGL ES 2 context.
#include <stdlib.h>
#include <stdio.h>
#include <assert.h>
#include <string.h>
typedef unsigned int U;
typedef void *P;
typedef unsigned char B;
extern P eglGetDisplay(P),eglCreateContext(P,P,P,int*),eglCreatePbufferSurface(P,P,int*);
extern U eglInitialize(P,int*,int*),eglBindAPI(U),eglChooseConfig(P,int*,P*,int,int*),eglMakeCurrent(P,P,P,P);
extern U glCreateShader(U),glCreateProgram(void),glGetError(void);
extern const char *glGetString(U);
extern int glGetUniformLocation(U,const char*);
extern void glShaderSource(U,int,const char**,int*),glCompileShader(U),glGetShaderiv(U,U,int*),glGetShaderInfoLog(U,int,int*,char*),glAttachShader(U,U),glBindAttribLocation(U,U,const char*),glLinkProgram(U),glGetProgramiv(U,U,int*),glGetProgramInfoLog(U,int,int*,char*),glUseProgram(U),glVertexAttrib4f(U,float,float,float,float),glVertexAttrib1f(U,float),glUniformMatrix4fv(int,int,B,const float*),glUniform1f(int,float),glUniform2f(int,float,float),glGenTextures(int,U*),glBindTexture(U,U),glTexImage2D(U,int,int,int,int,int,U,U,const void*),glTexParameteri(U,U,int),glClearColor(float,float,float,float),glClear(U),glEnable(U),glBlendFunc(U,U),glDrawArrays(U,int,int),glReadPixels(int,int,int,int,U,U,void*),glViewport(int,int,int,int);
#define T 0x0DE1
#define RGBA 0x1908
#define BYTE 0x1401
#define N 192
static U program;
static B pixels[N][2*N][4];
static void stage(U kind,const char *path){
 FILE*f=fopen(path,"rb");assert(f);
 char s[65536]={0};const char *src=s;assert(fread(s,1,sizeof(s)-1,f));fclose(f);
 U sh=glCreateShader(kind);glShaderSource(sh,1,&src,NULL);glCompileShader(sh);int ok;
 glGetShaderiv(sh,0x8B81,&ok);if(!ok){glGetShaderInfoLog(sh,sizeof(s),NULL,s);puts(s);exit(2);}
 glAttachShader(program,sh);
}
#define uni(name) glGetUniformLocation(program,name)
extern void glUniform1i(int,int),glActiveTexture(U),glUniform4f(int,float,float,float,float);
extern void glDisable(U),glScissor(int,int,int,int),glEnableVertexAttribArray(U),glVertexAttribPointer(U,int,U,B,int,const void*);
int main(int argc,char**argv){
 assert(argc==3);setenv("EGL_PLATFORM","surfaceless",1);
 P d=eglGetDisplay(NULL);assert(eglInitialize(d,NULL,NULL));assert(eglBindAPI(0x30A0));
 int attrs[]={0x3025,16,0x3033,1,0x3040,4,0x3024,8,0x3023,8,0x3022,8,0x3021,8,0x3038},n=0;
 P cfg;assert(eglChooseConfig(d,attrs,&cfg,1,&n)&&n);
 int wh[]={0x3057,2*N,0x3056,N,0x3038},ver[]={0x3098,2,0x3038};
 P p=eglCreatePbufferSurface(d,cfg,wh),c=eglCreateContext(d,cfg,NULL,ver);
 assert(eglMakeCurrent(d,p,p,c));
 program=glCreateProgram();stage(0x8B31,argv[1]);stage(0x8B30,argv[2]);
 char *names[]={"p","n","u","dummy"};
 for(int i=0;i<4;i++)glBindAttribLocation(program,i,names[i]);
 glLinkProgram(program);int ok;glGetProgramiv(program,0x8B82,&ok);
 if(!ok){char buf[2048];glGetProgramInfoLog(program,2048,NULL,buf);puts(buf);exit(2);}
 glUseProgram(program);glViewport(0,0,2*N,N);
 extern void glDrawElements(U,int,U,const void*),glUniform3f(int,float,float,float);
 glEnable(0x0B71);
 U tex;glGenTextures(1,&tex);glBindTexture(T,tex);
 glTexParameteri(T,0x2801,0x2601);glTexParameteri(T,0x2800,0x2601);
 for(int i=0;i<3;i++)glEnableVertexAttribArray(i);
 unsigned h[3];float params[4];
 while(fread(h,sizeof h,1,stdin)){
  assert(fread(params,sizeof params,1,stdin));glUniform3f(uni("c"),params[0],params[1],params[2]);
  glUniform2f(uni("a"),.15,-.16);glUniform1f(uni("scale"),params[3]);
  size_t len=h[0]*h[1]*4;B *im=malloc(len);assert(im&&fread(im,len,1,stdin));
  glTexImage2D(T,0,RGBA,h[0],h[1],0,RGBA,BYTE,im);free(im);
  glClear(0x4100);
  for(int j=0;j<h[2];j++){
   B* attr[4];U l;
   for(int k=0;k<4;k++){
    assert(fread(&l,4,1,stdin));attr[k]=malloc(l);assert(attr[k]&&fread(attr[k],l,1,stdin));
    if(k<3)glVertexAttribPointer(k,k==2?2:3,k==0?0x1406:k==1?0x1400:0x1403,k==1,0,attr[k]);
   }
   glDrawElements(4,l/2,0x1403,attr[3]);for(int k=0;k<4;k++)free(attr[k]);
  }
  glReadPixels(0,0,2*N,N,RGBA,BYTE,pixels);assert(!glGetError());
  fwrite(pixels,sizeof pixels,1,stdout);fflush(stdout);
 }
}
